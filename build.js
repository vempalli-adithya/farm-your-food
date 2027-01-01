const fs = require('fs')
const path = require('path')

const output = path.join(__dirname, 'dist')
fs.mkdirSync(output, { recursive: true })

for (const file of ['index.html', 'styles.css', 'app.js', 'data.js', 'supabase-config.js']) {
  fs.copyFileSync(path.join(__dirname, file), path.join(output, file))
}

for (const directory of ['images', 'docs']) {
  fs.cpSync(path.join(__dirname, directory), path.join(output, directory), { recursive: true })
}

console.log('Static site built in dist/')
