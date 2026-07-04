const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');
code = code.replace(/<InspectorSlider\s+(.*?)value=\{params\.([a-zA-Z0-9_]+)\}(.*?)\/>/gs, '<InspectorSlider $1value={params.$2} paramKey="$2" params={params} setParams={setParams}$3/>');
fs.writeFileSync('src/App.tsx', code);
