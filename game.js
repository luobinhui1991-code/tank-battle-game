/**
 * 坦克大战 - 双人对战
 * 玩家1：WASD 移动，空格射击
 * 玩家2：方向键移动，回车射击
 */

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const messageEl = document.getElementById('message');
const messageTextEl = document.getElementById('messageText');
const restartBtn = document.getElementById('restartBtn');
const score1El = document.getElementById('score1');
const score2El = document.getElementById('score2');

// 游戏配置
const CONFIG = {
    TANK_SIZE: 32,
    TANK_SPEED: 3,
    BULLET_SPEED: 6,
    BULLET_COOLDOWN: 300, // 毫秒
    BULLET_LIFETIME: 1500,
    WIN_SCORE: 5,
    WALL_SIZE: 40,
    COLORS: {
        p1: '#3498db',
        p1Dark: '#2980b9',
        p2: '#e74c3c',
        p2Dark: '#c0392b',
        wall: '#7f8c8d',
        wallDark: '#566573',
        bullet: '#f1c40f',
        bg: '#0d0d0d'
    }
};

// 按键状态
const keys = {};

// 游戏状态
let gameState = {
    score1: 0,
    score2: 0,
    roundOver: false,
    tanks: [],
    bullets: [],
    walls: [],
    particles: []
};

// 工具函数
function rectIntersect(r1, r2) {
    return r1.x < r2.x + r2.w &&
           r1.x + r1.w > r2.x &&
           r1.y < r2.y + r2.h &&
           r1.y + r1.h > r2.y;
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function distance(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
}

// 粒子效果
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.angle = Math.random() * Math.PI * 2;
        this.speed = Math.random() * 3 + 1;
        this.life = 1.0;
        this.decay = Math.random() * 0.03 + 0.02;
        this.size = Math.random() * 4 + 2;
    }

    update() {
        this.x += Math.cos(this.angle) * this.speed;
        this.y += Math.sin(this.angle) * this.speed;
        this.life -= this.decay;
        this.size *= 0.95;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, this.life);
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// 子弹类
class Bullet {
    constructor(x, y, direction, owner) {
        this.x = x;
        this.y = y;
        this.direction = direction;
        this.owner = owner;
        this.speed = CONFIG.BULLET_SPEED;
        this.radius = 4;
        this.createdAt = Date.now();
        this.active = true;
    }

    update() {
        this.x += Math.cos(this.direction) * this.speed;
        this.y += Math.sin(this.direction) * this.speed;

        // 边界检测
        if (this.x < 0 || this.x > canvas.width ||
            this.y < 0 || this.y > canvas.height) {
            this.active = false;
        }

        // 生命周期
        if (Date.now() - this.createdAt > CONFIG.BULLET_LIFETIME) {
            this.active = false;
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.fillStyle = CONFIG.COLORS.bullet;
        ctx.shadowColor = CONFIG.COLORS.bullet;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    getBounds() {
        return {
            x: this.x - this.radius,
            y: this.y - this.radius,
            w: this.radius * 2,
            h: this.radius * 2
        };
    }
}

// 墙壁类
class Wall {
    constructor(x, y, size) {
        this.x = x;
        this.y = y;
        this.w = size;
        this.h = size;
    }

    draw(ctx) {
        ctx.fillStyle = CONFIG.COLORS.wallDark;
        ctx.fillRect(this.x, this.y, this.w, this.h);
        ctx.fillStyle = CONFIG.COLORS.wall;
        ctx.fillRect(this.x + 2, this.y + 2, this.w - 4, this.h - 4);

        // 砖块纹理
        ctx.strokeStyle = CONFIG.COLORS.wallDark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(this.x + this.w / 2, this.y + 2);
        ctx.lineTo(this.x + this.w / 2, this.y + this.h - 2);
        ctx.moveTo(this.x + 2, this.y + this.h / 2);
        ctx.lineTo(this.x + this.w - 2, this.y + this.h / 2);
        ctx.stroke();
    }

    getBounds() {
        return { x: this.x, y: this.y, w: this.w, h: this.h };
    }
}

// 坦克类
class Tank {
    constructor(x, y, color, darkColor, controls, playerId) {
        this.x = x;
        this.y = y;
        this.size = CONFIG.TANK_SIZE;
        this.color = color;
        this.darkColor = darkColor;
        this.controls = controls;
        this.playerId = playerId;
        this.direction = playerId === 1 ? 0 : Math.PI;
        this.speed = CONFIG.TANK_SPEED;
        this.lastShot = 0;
        this.alive = true;
        this.respawnTimer = 0;
        this.blinkTimer = 0;
    }

    update() {
        if (!this.alive) {
            this.respawnTimer--;
            if (this.respawnTimer <= 0) {
                this.respawn();
            }
            return;
        }

        let dx = 0;
        let dy = 0;
        let moved = false;

        if (keys[this.controls.up]) {
            dy = -1;
            this.direction = -Math.PI / 2;
            moved = true;
        } else if (keys[this.controls.down]) {
            dy = 1;
            this.direction = Math.PI / 2;
            moved = true;
        }

        if (keys[this.controls.left]) {
            dx = -1;
            this.direction = Math.PI;
            moved = true;
        } else if (keys[this.controls.right]) {
            dx = 1;
            this.direction = 0;
            moved = true;
        }

        // 对角线移动时归一化
        if (dx !== 0 && dy !== 0) {
            dx *= 0.707;
            dy *= 0.707;
        }

        if (moved) {
            const nextX = this.x + dx * this.speed;
            const nextY = this.y + dy * this.speed;

            // 分别检测 X 和 Y 方向碰撞
            if (!this.checkCollision(nextX, this.y)) {
                this.x = nextX;
            }
            if (!this.checkCollision(this.x, nextY)) {
                this.y = nextY;
            }

            // 边界限制
            this.x = clamp(this.x, 0, canvas.width - this.size);
            this.y = clamp(this.y, 0, canvas.height - this.size);
        }

        // 射击
        if (keys[this.controls.shoot]) {
            this.shoot();
        }
    }

    checkCollision(newX, newY) {
        const bounds = { x: newX, y: newY, w: this.size, h: this.size };

        // 检测与其他坦克碰撞
        for (const tank of gameState.tanks) {
            if (tank !== this && tank.alive) {
                const tankBounds = tank.getBounds();
                if (rectIntersect(bounds, tankBounds)) {
                    return true;
                }
            }
        }

        // 检测与墙碰撞
        for (const wall of gameState.walls) {
            if (rectIntersect(bounds, wall.getBounds())) {
                return true;
            }
        }

        return false;
    }

    shoot() {
        const now = Date.now();
        if (now - this.lastShot < CONFIG.BULLET_COOLDOWN) return;
        this.lastShot = now;

        const centerX = this.x + this.size / 2;
        const centerY = this.y + this.size / 2;
        const spawnDist = this.size / 2 + 8;

        const bulletX = centerX + Math.cos(this.direction) * spawnDist;
        const bulletY = centerY + Math.sin(this.direction) * spawnDist;

        gameState.bullets.push(new Bullet(bulletX, bulletY, this.direction, this.playerId));
    }

    hit() {
        if (!this.alive) return;
        this.alive = false;
        this.respawnTimer = 120; // 约 2 秒

        // 爆炸粒子
        const centerX = this.x + this.size / 2;
        const centerY = this.y + this.size / 2;
        for (let i = 0; i < 20; i++) {
            gameState.particles.push(new Particle(centerX, centerY, this.color));
        }

        // 给对手加分
        if (this.playerId === 1) {
            gameState.score2++;
        } else {
            gameState.score1++;
        }

        updateScoreBoard();
        checkWin();
    }

    respawn() {
        this.alive = true;
        this.blinkTimer = 60;
        const spawnPoints = this.playerId === 1
            ? [{ x: 50, y: 50 }, { x: 50, y: canvas.height - 82 }, { x: canvas.width / 2 - 16, y: 50 }]
            : [{ x: canvas.width - 82, y: canvas.height - 82 }, { x: canvas.width - 82, y: 50 }, { x: canvas.width / 2 - 16, y: canvas.height - 82 }];

        // 找一个远离对手的复活点
        let bestPoint = spawnPoints[0];
        let bestDist = -1;
        const otherTank = gameState.tanks.find(t => t.playerId !== this.playerId);

        for (const point of spawnPoints) {
            let d = Infinity;
            if (otherTank && otherTank.alive) {
                d = distance(point.x, point.y, otherTank.x, otherTank.y);
            }
            if (d > bestDist) {
                bestDist = d;
                bestPoint = point;
            }
        }

        this.x = bestPoint.x;
        this.y = bestPoint.y;
        this.direction = this.playerId === 1 ? 0 : Math.PI;
    }

    draw(ctx) {
        if (!this.alive) return;

        // 复活闪烁
        if (this.blinkTimer > 0) {
            this.blinkTimer--;
            if (Math.floor(this.blinkTimer / 5) % 2 === 0) return;
        }

        ctx.save();
        const centerX = this.x + this.size / 2;
        const centerY = this.y + this.size / 2;

        ctx.translate(centerX, centerY);
        ctx.rotate(this.direction);

        // 坦克履带
        ctx.fillStyle = this.darkColor;
        ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);

        // 坦克主体
        ctx.fillStyle = this.color;
        ctx.fillRect(-this.size / 2 + 4, -this.size / 2 + 4, this.size - 8, this.size - 8);

        // 炮塔
        ctx.fillStyle = this.darkColor;
        ctx.beginPath();
        ctx.arc(0, 0, this.size / 5, 0, Math.PI * 2);
        ctx.fill();

        // 炮管
        ctx.fillStyle = this.color;
        ctx.fillRect(0, -4, this.size / 2 + 6, 8);

        ctx.restore();
    }

    getBounds() {
        return { x: this.x, y: this.y, w: this.size, h: this.size };
    }
}

// 初始化地图
function createWalls() {
    const walls = [];
    const size = CONFIG.WALL_SIZE;
    const cols = Math.floor(canvas.width / size);
    const rows = Math.floor(canvas.height / size);

    // 随机生成一些墙壁，留出出生区域
    for (let r = 2; r < rows - 2; r++) {
        for (let c = 2; c < cols - 2; c++) {
            // 跳过中心区域和出生点附近
            const x = c * size;
            const y = r * size;
            const centerDist = distance(x, y, canvas.width / 2, canvas.height / 2);

            if (centerDist < 100) continue;
            if (distance(x, y, 50, 50) < 100) continue;
            if (distance(x, y, canvas.width - 82, canvas.height - 82) < 100) continue;
            if (distance(x, y, 50, canvas.height - 82) < 100) continue;
            if (distance(x, y, canvas.width - 82, 50) < 100) continue;

            if (Math.random() < 0.18) {
                walls.push(new Wall(x, y, size));
            }
        }
    }

    // 确保地图四周边界
    return walls;
}

// 初始化游戏
function initGame() {
    gameState.score1 = 0;
    gameState.score2 = 0;
    gameState.roundOver = false;
    gameState.walls = createWalls();
    gameState.bullets = [];
    gameState.particles = [];

    gameState.tanks = [
        new Tank(50, 50, CONFIG.COLORS.p1, CONFIG.COLORS.p1Dark, {
            up: 'KeyW',
            down: 'KeyS',
            left: 'KeyA',
            right: 'KeyD',
            shoot: 'Space'
        }, 1),
        new Tank(canvas.width - 82, canvas.height - 82, CONFIG.COLORS.p2, CONFIG.COLORS.p2Dark, {
            up: 'ArrowUp',
            down: 'ArrowDown',
            left: 'ArrowLeft',
            right: 'ArrowRight',
            shoot: 'Enter'
        }, 2)
    ];

    updateScoreBoard();
    hideMessage();
}

function updateScoreBoard() {
    score1El.textContent = gameState.score1;
    score2El.textContent = gameState.score2;
}

function showMessage(text, color) {
    messageTextEl.textContent = text;
    messageTextEl.style.color = color || '#f1c40f';
    messageEl.classList.remove('hidden');
}

function hideMessage() {
    messageEl.classList.add('hidden');
}

function checkWin() {
    if (gameState.score1 >= CONFIG.WIN_SCORE) {
        showMessage('🎉 玩家 1 获胜！', CONFIG.COLORS.p1);
        gameState.roundOver = true;
    } else if (gameState.score2 >= CONFIG.WIN_SCORE) {
        showMessage('🎉 玩家 2 获胜！', CONFIG.COLORS.p2);
        gameState.roundOver = true;
    }
}

function resetRound() {
    gameState.bullets = [];
    gameState.particles = [];
    for (const tank of gameState.tanks) {
        tank.alive = true;
        tank.respawnTimer = 0;
        tank.blinkTimer = 0;
    }
    gameState.tanks[0].x = 50;
    gameState.tanks[0].y = 50;
    gameState.tanks[0].direction = 0;
    gameState.tanks[1].x = canvas.width - 82;
    gameState.tanks[1].y = canvas.height - 82;
    gameState.tanks[1].direction = Math.PI;
}

// 游戏循环
function gameLoop() {
    if (!gameState.roundOver) {
        // 更新坦克
        for (const tank of gameState.tanks) {
            tank.update();
        }

        // 更新子弹
        for (const bullet of gameState.bullets) {
            bullet.update();
        }
        gameState.bullets = gameState.bullets.filter(b => b.active);

        // 子弹碰撞检测
        for (const bullet of gameState.bullets) {
            if (!bullet.active) continue;

            // 与墙碰撞
            for (const wall of gameState.walls) {
                if (rectIntersect(bullet.getBounds(), wall.getBounds())) {
                    bullet.active = false;
                    // 小爆炸效果
                    gameState.particles.push(new Particle(bullet.x, bullet.y, '#bbb'));
                    break;
                }
            }

            // 与坦克碰撞
            for (const tank of gameState.tanks) {
                if (tank.alive && tank.playerId !== bullet.owner) {
                    if (rectIntersect(bullet.getBounds(), tank.getBounds())) {
                        bullet.active = false;
                        tank.hit();
                        break;
                    }
                }
            }
        }

        // 更新粒子
        for (const particle of gameState.particles) {
            particle.update();
        }
        gameState.particles = gameState.particles.filter(p => p.life > 0);
    }

    // 绘制
    draw();

    requestAnimationFrame(gameLoop);
}

function draw() {
    // 清空画布
    ctx.fillStyle = CONFIG.COLORS.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 绘制网格背景
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1;
    for (let x = 0; x <= canvas.width; x += CONFIG.WALL_SIZE) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += CONFIG.WALL_SIZE) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }

    // 绘制墙壁
    for (const wall of gameState.walls) {
        wall.draw(ctx);
    }

    // 绘制坦克
    for (const tank of gameState.tanks) {
        tank.draw(ctx);
    }

    // 绘制子弹
    for (const bullet of gameState.bullets) {
        bullet.draw(ctx);
    }

    // 绘制粒子
    for (const particle of gameState.particles) {
        particle.draw(ctx);
    }
}

// 事件监听
window.addEventListener('keydown', (e) => {
    keys[e.code] = true;

    // 防止方向键和空格滚动页面
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
    }
});

window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

restartBtn.addEventListener('click', () => {
    initGame();
});

// 启动游戏
initGame();
gameLoop();
