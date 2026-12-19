import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager'
import config from './config.json' with { type: 'json' }

process.env.APP_URL = config.APP_URL
const { createApp } = await import('./server.mjs')
const SecretId = config.STRIPE_SECRET_ARN
const client = new SecretsManagerClient({ region: SecretId.split(':')[3] })
const result = await client.send(new GetSecretValueCommand({ SecretId }))
const { STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET } = JSON.parse(result.SecretString)
createApp(STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET).listen(3000, '0.0.0.0')
