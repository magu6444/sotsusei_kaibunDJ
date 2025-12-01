# 音楽ファイルの事前読み込み

## 📁 フォルダ構成

```
gradient_torus/
├── public/
│   └── music/
│       ├── track1.mp3
│       ├── track2.mp3
│       ├── track3.mp3
│       ├── track4.mp3
│       └── track5.mp3
├── main.js
├── index.html
└── ...
```

## 🎵 音楽ファイルの追加方法

1. **音楽ファイルを配置**
   - `public/music/` フォルダに音楽ファイル(MP3, WAV, OGGなど)を配置
   - ファイル名は `track1.mp3`, `track2.mp3` などにする

2. **ファイル名を変更する場合**
   - `main.js` の `preloadedTracks` 配列を編集:
   ```javascript
   const preloadedTracks = [
     '/music/your-song-1.mp3',
     '/music/your-song-2.mp3',
     '/music/your-song-3.mp3'
   ];
   ```

3. **曲を追加/削除**
   - 配列に新しいパスを追加、または不要なものを削除

## ✨ 使い方

1. 音楽ファイルを `public/music/` に配置
2. ブラウザをリロード
3. 自動的に曲が読み込まれ、右下のプレイリストに表示されます
4. 曲をクリックして再生!

## 📝 注意事項

- ファイルが見つからない場合、コンソールに警告が表示されます
- 手動でファイルをアップロードすることも可能です
- ループ機能も使えます
