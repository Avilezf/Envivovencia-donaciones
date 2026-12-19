import { mkdirSync, cpSync, writeFileSync, rmSync } from 'node:fs'

const root = '.amplify-hosting'
const compute = root + '/compute/default'
const { APP_URL, STRIPE_SECRET_ARN } = process.env
if (!/^https:\/\/[a-z0-9.-]+\/?$/i.test(APP_URL) ||
    !/^arn:aws:secretsmanager:[a-z0-9-]+:\d{12}:secret:[\w/+=.@-]+$/.test(STRIPE_SECRET_ARN)) {
  throw Error('Configura APP_URL y STRIPE_SECRET_ARN para Amplify')
}
rmSync(root, { recursive: true, force: true })
mkdirSync(compute, { recursive: true })
for (const file of ['index.html','app.js','style.css']) {
  cpSync('apps/frontend/' + file, root + '/static/' + file)
}
cpSync('node_modules', compute + '/node_modules', {
  recursive: true,
  filter: path => !['node_modules/frontend','node_modules/backend','node_modules/.bin'].includes(path)
})
cpSync('apps/backend/server.js', compute + '/server.mjs')
cpSync('apps/backend/amplify.mjs', compute + '/amplify.mjs')
writeFileSync(compute + '/config.json', JSON.stringify({ APP_URL, STRIPE_SECRET_ARN }))
writeFileSync(root + '/deploy-manifest.json', JSON.stringify({
  version: 1,
  framework: { name: 'express', version: '5.3.0' },
  routes: [
    ...['/api/*','/webhook'].map(path => ({ path, target: { kind: 'Compute', src: 'default' } })),
    { path: '/*', target: { kind: 'Static' } }
  ],
  computeResources: [{name:'default', runtime:'nodejs24.x', entrypoint:'amplify.mjs'}]
}))
