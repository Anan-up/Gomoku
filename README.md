<p align="center">
  <img width="100%" src="https://repository-images.githubusercontent.com/1466416538/ec9a1d93-b922-491c-9f3e-7829863e8527" alt="Gomoku · Anan Island pixel art">
</p>

<p align="center">
  <strong><a href="https://github.com/Anan-up/Gomoku/releases/tag/v0.2">Download v0.2</a> · <a href="index.html">Source</a> · <a href="LICENSE">License</a> · <a href="https://github.com/Anan-up#user-content-01-studio">Anan Island</a></strong><br>
  <sub>English · <a href="README_Simplified_Chinese.md">简体中文</a> · <a href="README_Classical_Chinese.md">繁體中文</a></sub>
</p>

# Star Island Gomoku · 星岛五子棋

Play White against the computer, or share a screen with a friend. The game runs in your browser and the interface is in Simplified Chinese. Black opens at H8 in the computer game. What is your first move?

![A new game on the frosted glass board](assets/preview.jpg)

## Get started

| Edition | How to play |
| --- | --- |
| [Offline · Gomoku-v0.2.zip](https://github.com/Anan-up/Gomoku/releases/download/v0.2/Gomoku-v0.2.zip) | Extract the archive and open `gomoku.html`. This single file contains the game, sound and wallpapers. |
| [Bilibili Toy · Gomoku-Toy-v0.2.zip](https://github.com/Anan-up/Gomoku/releases/download/v0.2/Gomoku-Toy-v0.2.zip) | Upload the ZIP directly. The entry point is `index.html` at its root. |
| Source checkout | Keep the files together and open `index.html`. The original `gomoku.html` entry also opens the game. |

## Play a game

Place a stone on an empty intersection. Five or more in a straight line wins, including diagonals. There are no forbidden moves. A full 15 × 15 board without a winner is a draw.

- **人机对弈 · Computer** — The computer always plays Black at full strength. An undo takes back your last white stone and the computer's reply, if it has made one.
- **同屏双人 · Local two-player** — Take turns on one device, starting with Black. Each undo removes one stone.
- **悔棋 · Undo** — Undo as often as you like, even after the game ends. The results show how many times you used it.
- **棋谱 · Replay** — Select a move to see the board at that point. Return to the live position to keep playing.

The two modes keep separate boards while the page is open. **Reloading or closing the page clears both games.** Only display, sound and input preferences are stored locally. There is no leaderboard, score submission or game save.

## Controls and mobile play

<img align="right" width="235" src="assets/preview-mobile.png" alt="Compact layout in a phone's half-screen view">

Tap to place a stone, or drag to check the coordinates before releasing. Enable **二次确认** in the menu to confirm a move with a second tap. In the compact view use **菜单** to access the move list and settings.

| Key | Action |
| --- | --- |
| Arrow keys | Move the cursor on the focused board |
| Enter or Space | Place a stone |
| U / N | Undo / start a new game |
| Left / Right during replay | Previous / next move |
| Esc | Close a panel, leave replay or cancel the selected point |

The wallpaper switches between landscape and portrait video automatically. You can lock the orientation or choose from 20 still backgrounds. If audio does not start immediately, tap the board. Music and effects have separate switches.

<br clear="right">

## Bilibili Toy

When available, the Toy SDK supplies safe-area insets, orientation and player audio state. An audible host video temporarily mutes the game. **邀请好友** shares the game page or creates a QR code where supported. Both players in a local match use the same device.

## Development

The game uses Canvas 2D and plain JavaScript. `game.js` handles turns and replay, `board.js` draws the board, `wallpaper.js` manages media and `toy.js` adapts host features. `brain.js` runs `engine.js` in a worker with a time-sliced fallback. The engine uses iterative deepening, alpha-beta search and forcing sequences. Its time budget limits the search depth, so a win is never guaranteed.

No build is required to play. To produce both release archives, install Node.js and run the following in the project root.

```sh
npm install
npm run build
```

The build uses JSZip, checks the contents and CRCs, and writes both archives to `dist/`. The Toy package loads the official SDK over HTTP(S) pages. The standalone edition works entirely offline.

## License

[MIT](LICENSE) · Anan-up
