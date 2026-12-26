// Next writes the absolute build folder into these manifests, which would put the
// builder's home folder in the npm package. Runs from prepack, after next build.
import fs from 'node:fs'
import os from 'node:os'

for (const file of ['.next/required-server-files.json', '.next/required-server-files.js']) {
  const text = fs.readFileSync(file, 'utf8').split(process.cwd()).join('/myne')
  if (text.includes(os.homedir())) throw new Error(`${file} still contains the home folder`)
  fs.writeFileSync(file, text)
}
