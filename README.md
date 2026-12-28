# Chrome Extensions

Two small Chrome extensions with no build step.

## <img src="para-translate/icons/icon32.png" width="24" alt=""> Para Translate

Select English text on any page to see a Traditional Chinese translation beside it.

Works without an API key, using Chrome's built-in translator. To use Gemini instead, click the toolbar icon and enter a Gemini API key. The selected text, the text around it, and the page title are then sent to Google's Gemini API.

Requires Chrome 138 or later.

## <img src="yt-transcript/icons/icon32.png" width="24" alt=""> YouTube Transcript Reader

Open a YouTube video and click the toolbar icon to read its transcript on a clean page. Click a paragraph to copy it, together with a prompt for translating it into Traditional Chinese.

## Install

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select `para-translate` or `yt-transcript`.

## License

[MIT](LICENSE)
