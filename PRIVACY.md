# Privacy

BriefReady processes pasted project text in memory for the current request. It has no database, account system, or request text logging. Avoid pasting sensitive personal or confidential information.

When a provider key is configured, the application masks common email addresses, phone numbers, and recognizable OpenAI or Google API keys before sending request and reply text to the selected provider through the Vercel AI SDK. The key is read on the server and must not use a `NEXT_PUBLIC_` variable. Quote offsets are mapped back to the original text for the user's own results.

To let you pick up where you left off, the current request and its analysis are saved in your own browser using localStorage. This stays on your device, is never sent to a server, and is not an account or a database. Use the Clear button in the top bar, or Start fresh in the request panel, to remove it at any time. Clearing also runs when you empty the request. Nothing is kept across different devices or browsers.

The API has a 6,000 character input limit, a 20 second model timeout, and a best effort in process request limiter. This is a prototype privacy description, not a legal privacy notice. The deployment owner should review provider retention terms and publish their own notice before inviting external users.
