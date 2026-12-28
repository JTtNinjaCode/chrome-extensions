# Para Translate

A small Chrome extension for reading English articles and YouTube transcripts in Traditional Chinese. No build step.

- **Translate:** select English text on a page to see the translation beside it.
- **YouTube transcripts:** open a video and click the toolbar icon to read its transcript on a clean page. Select text there to translate it, or click a paragraph to copy it with a translation prompt.

Works without an API key, using Chrome's built-in translator. To use Gemini instead, click the toolbar icon on any page other than YouTube and enter a Gemini API key. The selected text, the text around it, and the page title are then sent to Google's Gemini API.

Requires Chrome 138 or later.

## Install

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the `para-translate` folder.

## License

[MIT](LICENSE)
