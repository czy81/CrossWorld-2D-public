@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist node_modules (
  echo 第一次用，先装一个库（puppeteer-core），大约半分钟……
  call npm install --no-audit --no-fund
)
echo 读官网的程序：4300（没有页面）    示例商家官网：http://localhost:4301    商家布展：http://localhost:4400/merchant.html
echo 关掉这个窗口就停止。
node server.js
pause
