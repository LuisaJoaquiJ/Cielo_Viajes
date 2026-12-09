export default () => ({
  app: {
    port: Number(process.env.PORT ?? 3001),
    prefix: process.env.API_PREFIX ?? 'api',
  },
  cors: {
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3000',
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  },
  payments: {
    provider: process.env.PAYMENTS_PROVIDER ?? 'manual',
    simulationEnabled: process.env.PAYMENTS_SIMULATION_ENABLED === 'true',
    webhookSecret: process.env.PAYMENTS_WEBHOOK_SECRET ?? '',
    frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:3000',
    wompi: {
      publicKey: process.env.WOMPI_PUBLIC_KEY ?? '',
      privateKey: process.env.WOMPI_PRIVATE_KEY ?? '',
      integritySecret: process.env.WOMPI_INTEGRITY_SECRET ?? '',
      eventsSecret: process.env.WOMPI_EVENTS_SECRET ?? '',
    },
    mercadoPago: {
      accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN ?? '',
      webhookSecret: process.env.MERCADOPAGO_WEBHOOK_SECRET ?? '',
    },
  },
});
