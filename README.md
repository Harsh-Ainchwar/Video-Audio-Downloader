# Full-Stack Media Downloader

A high-performance web application that allows users to download high-quality YouTube videos and audio extracts. It securely interfaces with `yt-dlp` and `FFmpeg` to bypass standard resolution limits, merging independent video and audio streams on the fly.

## 🤖 Built with AI (My Learning Journey)
I built this project in collaboration with AI. My primary goal for this repository was twofold:
1. **To build a functional, complex product.**
2. **To learn how to engineer software *with* AI.** I wanted to move beyond basic code generation and learn how to gain granular control over AI tools. Throughout this project, I used AI as a pair-programmer to understand complex backend concepts—like managing asynchronous child processes, handling file system concurrency, and debugging memory leaks—allowing me to architect a production-ready system faster while deeply understanding the underlying mechanics.

## ✨ Key Features

* **Dynamic Format Parsing:** Utilizes `yt-dlp -J` to securely fetch and parse JSON metadata, extracting clean, unique resolution options for the user.
* **High-Quality Merging:** Requests independent high-definition video and high-bitrate audio streams, merging them synchronously via `FFmpeg`.
* **Concurrency Safe:** Generates unique, timestamped file identifiers to prevent read/write collisions when multiple users download simultaneously.
* **Automated Server Janitor:** Implements a background `setInterval` worker that sweeps the directory hourly, permanently deleting abandoned `.part` or interrupted files to prevent server storage leaks.
* **Asynchronous UI:** Built with the modern `Fetch API` to provide seamless, single-page loading states without hard browser refreshes.

## 🛠️ Technologies Used

### Backend
* **Node.js & Express.js:** Core server architecture and API routing.
* **child_process (`spawn`):** Secure execution of command-line tools, avoiding `exec` shell injection vulnerabilities.
* **yt-dlp:** Core media stream extraction.
* **FFmpeg:** Synchronous media merging and audio formatting.
* **fs & path:** Native Node modules for reliable file system management and cleanup.

### Frontend
* **HTML5 & CSS3:** Responsive UI and loading state animations.
* **Vanilla JavaScript:** DOM manipulation and asynchronous request handling.
* **Fetch API & Blob Objects:** Handling binary data streams directly in the browser to trigger native file downloads gracefully.

## 🚀 Getting Started

### Prerequisites
To run this project locally, you must have the following installed on your machine:
1.  [Node.js](https://nodejs.org/) (v14 or higher)
2.  [FFmpeg](https://ffmpeg.org/download.html) (Must be added to your system's PATH)
3.  [yt-dlp](https://github.com/yt-dlp/yt-dlp) (Must be available in your system's command line environment)


