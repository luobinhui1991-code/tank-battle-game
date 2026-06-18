# 坦克大战 - 双人对战

一个使用纯 HTML5 Canvas + JavaScript 实现的本地双人对战坦克大战游戏，无需任何依赖，直接在浏览器中打开即可游玩。

## 🎮 游戏玩法

- **玩家 1（蓝色坦克）**：`WASD` 移动，`空格键` 射击
- **玩家 2（红色坦克）**：`方向键` 移动，`回车键` 射击
- 先赢得 **5 局** 的玩家获胜
- 击中对方坦克得 1 分，被击中后会在安全位置复活

## 🚀 开始游戏

直接用浏览器打开 `index.html` 文件即可：

```bash
# 在 Windows 上
start index.html

# 在 macOS 上
open index.html

# 在 Linux 上
xdg-open index.html
```

或者用任意静态文件服务器启动：

```bash
# Python 3
python -m http.server 8080

# Node.js
npx serve .
```

然后在浏览器访问 `http://localhost:8080`。

## 📁 文件结构

```
.
├── index.html    # 游戏页面
├── style.css     # 样式文件
├── game.js       # 游戏核心逻辑
└── .gitignore    # Git 忽略规则
```

## ✨ 功能特性

- 本地双人对战
- 碰撞检测（坦克 vs 墙壁、子弹 vs 墙壁、子弹 vs 坦克）
- 爆炸粒子效果
- 随机地图生成
- 复活无敌闪烁
- 计分与胜负判定
- 响应式界面设计

## 🛠 技术栈

- HTML5 Canvas
- 原生 JavaScript（ES6+）
- CSS3

## 📄 许可

MIT License
