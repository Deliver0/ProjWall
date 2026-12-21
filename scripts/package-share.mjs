import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = args => execFileSync(process.execPath, args, { cwd: root, stdio: 'inherit', windowsHide: true });
run(['node_modules/typescript/bin/tsc', '-b']);
run(['node_modules/vite/bin/vite.js', 'build']);
const tag = new Date().toISOString().replace(/[:.]/g, '-');
const folder = path.join(root, 'releases', `ProjWall-Windows-${tag}`);
const web = path.join(folder, 'web');
fs.mkdirSync(web, { recursive: true });
for (const dir of ['assets', 'fonts']) fs.cpSync(path.join(root, 'dist', dir), path.join(web, dir), { recursive: true });
for (const name of fs.readdirSync(path.join(root, 'dist'))) {
  if (/^(favicon-.*\.(svg|ico)|apple-touch-icon-.*\.png)$/.test(name)) fs.copyFileSync(path.join(root, 'dist', name), path.join(web, name));
}
const index = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8').replace(/\s*<script src="\/autosync-storage\.js"><\/script>/, '');
fs.writeFileSync(path.join(web, 'index.html'), index.replace('<head>', '<head><meta name="projwall-portable" content="1">'));
fs.copyFileSync(path.join(root, 'scripts/portable/shortcuts.mjs'), path.join(folder, 'shortcuts.mjs'));
fs.writeFileSync(path.join(web, 'flow-storage.json'), JSON.stringify({ flows: {} }));
fs.copyFileSync(path.join(root, 'scripts/portable/launcher.mjs'), path.join(folder, 'launcher.mjs'));
fs.copyFileSync(path.join(root, 'LICENSE'), path.join(folder, 'LICENSE.txt'));
fs.copyFileSync(path.join(root, 'THIRD_PARTY_NOTICES.md'), path.join(folder, 'THIRD_PARTY_NOTICES.md'));
fs.mkdirSync(path.join(folder, 'runtime'));
fs.copyFileSync(process.execPath, path.join(folder, 'runtime/node.exe'));
const license = path.join(path.dirname(process.execPath), 'LICENSE');
if (!fs.existsSync(license)) throw new Error('Node runtime LICENSE not found.');
fs.copyFileSync(license, path.join(folder, 'runtime/LICENSE.txt'));
const bat = option => [
  '@echo off', 'setlocal DisableDelayedExpansion', 'chcp 65001 >nul',
  'cd /d "%~dp0" || (echo 请完整解压到本地文件夹。 & pause & exit /b 1)',
  'echo [%date% %time%] ProjWall ' + (option || 'start') + ' >>launcher.log || (echo 无法写入日志，请解压到可写目录。 & pause & exit /b 1)',
  'echo 正在运行 ProjWall，请稍候...',
  'for %%F in ("runtime\\node.exe" "launcher.mjs") do if not exist %%F (',
  '  echo ERROR: Missing %%~F >>launcher.log',
  '  echo 缺少 %%~F，请完整解压 Windows x64 安装包，勿直接在压缩包中运行。',
  '  pause', '  exit /b 1', ')',
  '"runtime\\node.exe" "launcher.mjs" ' + option,
  'if "%errorlevel%"=="0" exit /b 0',
  'echo Exit code: [%errorlevel%] >>launcher.log',
  'echo 操作失败，请查看本目录 launcher.log 的最后几行。',
  'pause', 'exit /b 1', ''
].join('\r\n');
fs.writeFileSync(path.join(folder, '启动项目墙.bat'), bat(''));
fs.writeFileSync(path.join(folder, '停止项目墙.bat'), bat('--stop'));
fs.writeFileSync(path.join(folder, '先看我.txt'), '\ufeff'+[
  'ProjWall 项目墙 · Windows 免安装版（64位）', '',
  '1. 将整个压缩包解压到固定文件夹，不要在压缩包里直接运行。',
  '2. 双击“启动项目墙.bat”，浏览器自动打开；命令行窗口自动关闭。',
  '3. 不需要安装 Node.js，也不需要 npm install。推荐用同一个 Edge 或 Chrome 浏览器。',
  '4. 再次双击会重新打开页面；不用时可运行“停止项目墙.bat”。', '',
  '启动失败时请查看 launcher.log 最后几行。若提示端口被占用，请先在旧目录停止旧版。',
  '数据说明：',
  '只包含通用示例项目，没有发送者的真实项目、归档或日历。',
  '项目数据保存在当前电脑、当前浏览器本地，不会自动同步给其他人。',
  '定期点击顶部“保存”备份；换电脑或浏览器时用“导入”恢复。不要清除此站点的浏览器数据。',
  '默认地址：http://127.0.0.1:4187/；保持端口不变以便继续读取自己的数据。', '',
  '可选：在 %USERPROFILE%\\.projwall\\shortcuts 下放入自己信任的 .lnk 快捷方式，刷新后从“脚本”打开。',
  '操作：新建项目、添加任务；Ctrl拖框多选，拖标题栏整体移动；每个项目均可打开流程图。',
  '支持四种主题、聚焦、日历、倒计时和归档。已归档任务仍出现在对应项目流程图中。',
  '这是各自独立使用的版本，不是多人同时编辑或共享数据的版本。',
].join('\r\n'));
let notices = '';
const visited = new Set();
const collect = name => {
  if (visited.has(name)) return; visited.add(name);
  const dir = path.join(root,'node_modules',name);
  const pkg = JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8'));
  notices += `\n\n${pkg.name} ${pkg.version}\n`;
  for (const file of fs.readdirSync(dir)) if (/^(license|licence|copying)(\..*)?$/i.test(file)) notices += fs.readFileSync(path.join(dir,file),'utf8')+'\n';
  for (const dep of Object.keys(pkg.dependencies || {})) collect(dep);
};
const pkg = JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
for (const name of Object.keys(pkg.dependencies)) collect(name);
fs.writeFileSync(path.join(folder,'ThirdPartyNotices.txt'),notices);
// Only whitelist files above are packaged. Personal autosync scripts, flow definitions,
// backups, logs, source files and prototype folders never enter this directory.
execFileSync('powershell.exe', ['-NoProfile','-NonInteractive','-Command',
  'Compress-Archive -LiteralPath $env:PROJWALL_PACKAGE_FOLDER -DestinationPath $env:PROJWALL_PACKAGE_ZIP'], {
  cwd: root, windowsHide: true, stdio: 'inherit',
  env: { ...process.env, PROJWALL_PACKAGE_FOLDER: folder, PROJWALL_PACKAGE_ZIP: folder+'.zip' },
});
console.log(JSON.stringify({ folder, zip: folder+'.zip' }));
