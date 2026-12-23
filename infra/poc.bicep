param location string
param environmentName string
param registryHost string
param identityName string
param vaultName string
param imageTag string
param publicOrigin string
param mapsEnabled bool = false

resource environment 'Microsoft.App/managedEnvironments@2025-01-01' existing = {
  name: environmentName
}
resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' existing = {
  name: identityName
}
var secrets = concat(['database-url', 'migration-url', 'admin-password-hash'], mapsEnabled ? ['maps-key'] : [])
resource app 'Microsoft.App/containerApps@2025-01-01' = {
  name: 'auvrelis-poc'
  location: location
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${identity.id}': {}
    }
  }
  properties: {
    environmentId: environment.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        allowInsecure: false
        targetPort: 3000
        transport: 'auto'
      }
      registries: [
        {
          server: registryHost
          identity: identity.id
        }
      ]
      secrets: [for name in secrets: {
        name: name
        keyVaultUrl: 'https://${vaultName}.vault.azure.net/secrets/auvrelis-${name}'
        identity: identity.id
      }]
    }
    template: {
      scale: {
        minReplicas: 0
        maxReplicas: 1
      }
      initContainers: [
        {
          name: 'migrate'
          image: '${registryHost}/auvrelis/api:${imageTag}'
          command: ['sh', '-ec', 'node infra/check-database.mjs --migrate && npm run db:migrate']
          env: [
            { name: 'DATABASE_URL', secretRef: 'migration-url' }
          ]
          resources: { cpu: json('0.25'), memory: '0.5Gi' }
        }
      ]
      containers: [
        {
          name: 'api'
          image: '${registryHost}/auvrelis/api:${imageTag}'
          env: concat([
            { name: 'DATABASE_URL', secretRef: 'database-url' }
            { name: 'ADMIN_PASSWORD_HASH', secretRef: 'admin-password-hash' }
            { name: 'CORS_ORIGINS', value: publicOrigin }
          ], mapsEnabled ? [{ name: 'AZURE_MAPS_KEY', secretRef: 'maps-key' }] : [])
          resources: { cpu: json('0.25'), memory: '0.5Gi' }
          probes: [
            {
              type: 'Readiness'
              httpGet: { path: '/health', port: 3001 }
              periodSeconds: 10
              timeoutSeconds: 5
            }
          ]
        }
        {
          name: 'web'
          image: '${registryHost}/auvrelis/web:${imageTag}'
          resources: { cpu: json('0.25'), memory: '0.5Gi' }
        }
      ]
    }
  }
}
output url string = 'https://${app.properties.configuration.ingress.fqdn}'
