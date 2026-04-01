const express = require("express");
const app = express();
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const port = 3000;

app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));

// Helper function to safely delete files after download or errors
const safelyDeleteFile = (filePath) => {
    fs.unlink(filePath, (err) => {
        if (err && err.code !== 'ENOENT') {
            console.error(`Failed to delete file ${filePath}:`, err);
        }
    });
};

// SECURITY FEATURE: HTML Sanitizer to prevent XSS attacks from malicious video titles
const escapeHTML = (str) => {
    if (!str) return 'Video';
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
};

// ---------------------------------------------------------
// ROUTE 1: Fetch Available Formats & Generate UI
// ---------------------------------------------------------
app.post("/formats", (req, res) => {
    const url = req.body.url;

    // SECURITY & FEATURE FEATURE: Universal URL Validation
    // This allows YouTube AND other platforms (TikTok, Twitter, etc.)
    const generalUrlRegex = /^(https?:\/\/)[^\s$.?#].[^\s]*$/i;
    if (!generalUrlRegex.test(url)) {
        return res.status(400).send("Please enter a valid web URL ❌");
    }

    // Safely spawn yt-dlp to get JSON data
    const yt = spawn("yt-dlp", ["-J", url]);
    let jsonOutput = "";

    yt.stdout.on("data", (chunk) => {
        jsonOutput += chunk.toString();
    });

    yt.on("close", (code) => {
        if (code !== 0) {
            return res.send("Failed to fetch formats or unsupported website ❌");
        }

        try {
            const data = JSON.parse(jsonOutput);
            
            // Extract unique resolutions
            const heights = new Set();
            if (data.formats) {
                data.formats.forEach(f => {
                    if (f.vcodec !== 'none' && f.height) {
                        heights.add(f.height);
                    }
                });
            }

            const sortedResolutions = Array.from(heights).sort((a, b) => b - a);
            let buttonsHTML = "";

            sortedResolutions.forEach(height => {
                buttonsHTML += `
                    <button class="download-btn" data-url="${url}" data-resolution="${height}" style="margin:5px;">
                        Download ${height}p
                    </button>
                `;
            });

            buttonsHTML += `
                <button class="download-btn" data-url="${url}" data-resolution="audio" style="margin:5px;">
                    Download Audio Only
                </button>
            `;

            const safeTitle = escapeHTML(data.title);

            // Send the UI payload back to the client
            res.send(`
                <html>
                <head>
                    <title>Select Quality</title>
                    <link rel="stylesheet" href="/style.css">
                </head>
                <body>
                    <h2>Select Quality for: ${safeTitle}</h2>
                    <div>${buttonsHTML}</div>

                    <div id="loader" class="loader-overlay">
                        <div class="spinner"></div>
                        <p>Downloading and Merging... Please wait.</p>
                        <p style="font-size: 14px; color: #aaa;">(This may take a few minutes for high-quality video)</p>
                    </div>

                    <script>
                        const buttons = document.querySelectorAll('.download-btn');
                        const loader = document.getElementById('loader');

                        buttons.forEach(btn => {
                            btn.addEventListener('click', async () => {
                                const url = btn.getAttribute('data-url');
                                const resolution = btn.getAttribute('data-resolution');

                                loader.style.display = 'flex';

                                try {
                                    const response = await fetch('/download-format', {
                                        method: 'POST',
                                        headers: {
                                            'Content-Type': 'application/x-www-form-urlencoded',
                                        },
                                        body: new URLSearchParams({ url, resolution })
                                    });

                                    if (!response.ok) throw new Error('Download failed on server');

                                    let filename = resolution === 'audio' ? 'download.mp3' : 'download.mp4';
                                    const disposition = response.headers.get('Content-Disposition');
                                    if (disposition && disposition.includes('attachment')) {
                                        const filenameMatch = disposition.match(/filename="?([^"]+)"?/);
                                        if (filenameMatch && filenameMatch.length === 2) filename = filenameMatch[1];
                                    }

                                    const blob = await response.blob();
                                    const downloadUrl = window.URL.createObjectURL(blob);
                                    const a = document.createElement('a');
                                    a.style.display = 'none';
                                    a.href = downloadUrl;
                                    a.download = filename;
                                    document.body.appendChild(a);
                                    a.click();
                                    
                                    window.URL.revokeObjectURL(downloadUrl);
                                    a.remove();

                                } catch (error) {
                                    alert("An error occurred during download: " + error.message);
                                    console.error(error);
                                } finally {
                                    loader.style.display = 'none';
                                }
                            });
                        });
                    </script>
                </body>
                </html>
            `);

        } catch (error) {
            console.error("JSON Parse Error:", error);
            res.send("Failed to process format data ❌");
        }
    });
});

// ---------------------------------------------------------
// ROUTE 2: Process Download & Merge
// ---------------------------------------------------------
app.post("/download-format", (req, res) => {
    const { url, resolution } = req.body;

    // SECURITY FEATURE: Universal URL Validation
    const generalUrlRegex = /^(https?:\/\/)[^\s$.?#].[^\s]*$/i;
    if (!generalUrlRegex.test(url)) {
        return res.status(400).send("Invalid URL ❌");
    }

    // SECURITY FEATURE: Strict Resolution Validation
    const isAudioOnly = resolution === "audio";
    if (!isAudioOnly && !/^\d+$/.test(resolution)) {
        return res.status(400).send("Invalid resolution format ❌");
    }

    // Concurrency Safety: Unique filenames
    const uniqueId = Date.now();
    const extension = isAudioOnly ? "mp3" : "mp4";
    const fileName = `download_${uniqueId}.${extension}`;
    const filePath = path.join(__dirname, fileName);

    let formatArgs = [];
    if (isAudioOnly) {
        formatArgs = ["-x", "--audio-format", "mp3", "-o", filePath, url];
    } else {
        // Fallback added to the string: If the site doesn't split audio/video like YouTube, 
        // it falls back to the absolute best pre-merged format it can find at that resolution.
        const formatString = `bestvideo[height<=${resolution}]+bestaudio/best[height<=${resolution}]/best`;
        formatArgs = [
            "-f", formatString,
            "--merge-output-format", "mp4",
            "-o", filePath, 
            url
        ];
    }

    const yt = spawn("yt-dlp", formatArgs);

    yt.on("close", (code) => {
        if (code !== 0) {
            return res.status(500).send("Download failed on the server side ❌");
        }

        res.download(filePath, fileName, (err) => {
            if (err) {
                console.error("Express download error:", err);
            }
            safelyDeleteFile(filePath);
        });
    });
});

// ---------------------------------------------------------
// ROUTE 3: Serve Homepage
// ---------------------------------------------------------
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html")); // Note: Ensures it points to /public
});

// ---------------------------------------------------------
// SERVER JANITOR: Background Cleanup Routine
// ---------------------------------------------------------
const CLEANUP_INTERVAL = 1000 * 60 * 60; // 1 hour
const MAX_FILE_AGE = 1000 * 60 * 60 * 2; // 2 hours

setInterval(() => {
    console.log("🧹 Running background cleanup...");
    
    fs.readdir(__dirname, (err, files) => {
        if (err) return;

        const now = Date.now();
        
        files.forEach(file => {
            if (file.startsWith("download_") || file.endsWith(".part")) {
                const filePath = path.join(__dirname, file);
                
                fs.stat(filePath, (statErr, stats) => {
                    if (statErr) return; 

                    if (now - stats.birthtimeMs > MAX_FILE_AGE) {
                        fs.unlink(filePath, (unlinkErr) => {
                            if (!unlinkErr) {
                                console.log(`🗑️ Deleted abandoned file: ${file}`);
                            }
                        });
                    }
                });
            }
        });
    });
}, CLEANUP_INTERVAL);

// ---------------------------------------------------------
// START SERVER
// ---------------------------------------------------------
app.listen(port, () => {
    console.log(`🚀 Server started safely on http://localhost:${port}`);
});