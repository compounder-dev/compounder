const fs = require('node:fs')
const { chromium, webkit } = require('playwright')
module.exports = () =>
  process.env.BROWSER === 'webkit'
    ? webkit.launch({ executablePath: process.env.WEBKIT })
    : chromium.launch({
        executablePath:
          process.env.CHROME ||
          (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined),
      })
