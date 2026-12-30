# BanaType

A free, open-source Windows app for learning to type with all ten fingers. It works offline, needs no account or installation, and is about 1 MB.

- **A full course**: more than 70 short lessons, from F and J to capitals, numbers, symbols and long texts. Each earns up to three bananas for accuracy and speed.
- **Keyboard and hands on screen** show which finger goes where, including which Shift key to hold.
- **Made for your keyboard**: US, UK, German, French, Dvorak and Colemak, detected from Windows. The course adapts to each one.
- **Practice**: drills for your weakest keys, speed tests, sentences, and any text you paste in.
- **Progress**: speed over time, a map of your keys, a daily goal and a streak.
- **Light, Dark and Black themes**, each recolorable from a palette of 50 colors.
- **Sharp on any screen**: drawn at your monitor's full resolution, at the size you like.
- **Hide anything**: the Customize menu (F2) switches every part of the screen on or off, down to bare text.
- **Yours to change**: fonts, text size, sounds, lesson length, target speed, how mistakes work, and your own layouts.

## Run it

Needs 64-bit Windows 10 or 11. The WebView2 runtime it uses is already part of Windows 11 and most Windows 10 PCs.

```powershell
powershell -ExecutionPolicy Bypass -File .\build.ps1
```

This makes `dist\BanaType.exe`. There is nothing to install first: it uses the C# compiler that ships with Windows. The first build downloads Microsoft's WebView2 SDK (9.9 MB) and checks its hash. Add `-Zip` to pack a copy for sharing.

## Your data

BanaType is fully portable. Everything it stores is in the `data` folder next to `BanaType.exe`, as plain JSON files.

- **Move it**: move the whole folder, for example to a USB stick or another PC.
- **Update it**: unpack the new version over the old one. Your `data` folder isn't part of the download, so it stays.
- **Remove it**: delete the folder. That deletes your progress too, so use **Settings > Export** first if you want to keep it.

The app has to be in a folder it can write to, so not in `Program Files`. Don't run one shared copy on two PCs at the same time.

`settings`, `progress`, `history`, `keys`, `lessons`, `themes` and `layouts` are the files worth backing up. The `webview` folder is only a browser cache.

BanaType itself never uses the network, and its pages are blocked from doing so. The WebView2 runtime belongs to Windows and is updated by Microsoft.

## Make it your own

**Colors**: Customize (F2) > Look. Pick Light, Dark or Black, then click any color to change it. **Save as a new theme** keeps your version as its own theme, which can be exported and shared.

**Layouts**: Settings > Keyboard layout > Export gives you a file to start from. Change it and import it again:

```json
{
  "name": "My layout",
  "iso": true,
  "text": "en",
  "base":  ["^1234567890ß´", "qwertzuiopü+", "asdfghjklöä#", "<yxcvbnm,.-"],
  "shift": ["°!\"§$%&/()=?`", "QWERTZUIOPÜ*", "ASDFGHJKLÖÄ'", ">YXCVBNM;:_"],
  "dead": "^´`"
}
```

Each row lists the characters from left to right, with a space where there is none. `iso` means a tall Enter key and an extra key next to the left Shift. On keyboards without that extra key, start the last row with a space. `altgr` is optional and works like `shift`. `dead` lists accent keys that wait for a second key.

**Practice languages**: add words and sentences to `src/ui/js/words.js`.

## Code

| Where | What |
| --- | --- |
| `src/host/Program.cs` | The window, resolution, file storage and title bar (C# 5, .NET Framework 4.8) |
| `src/ui/js/engine.js` | Typing logic, speed, accuracy and ratings |
| `src/ui/js/curriculum.js` | Lessons and the text they generate |
| `src/ui/js/layouts.js` | Keyboard layouts and which finger presses what |
| `src/ui/js/keyboard.js` | The drawn keyboard and hands |
| `src/ui/js/customize.js`, `look.js` | The Customize menu, with themes, colors and display |
| `src/ui/js/themes.js`, `parts.js` | The themes and palette, and everything that can be hidden |
| `src/ui/js/session.js`, `app.js` | The typing screen and all other pages |

The interface is plain HTML, CSS and JavaScript with no build step. To work on it in a browser, and to run the tests:

```powershell
python -m http.server 8765
```

Then open `http://localhost:8765/src/ui/index.html` or `http://localhost:8765/tests/index.html`. `BanaType.exe --dev` turns on the developer tools in the app.

Speed counts five characters as one word. Pauses longer than five seconds count as five.

## License

[MIT](LICENSE)
