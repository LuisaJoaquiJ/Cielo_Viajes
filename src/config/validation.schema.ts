import * as Joi from 'joi';

export const validationSchema = Joi.object({
  API_PREFIX: Joi.string().default('api'),
  DATABASE_URL: Joi.string().uri().required(),
  FRONTEND_URL: Joi.string().uri().default('http://localhost:3000'),
  JWT_EXPIRES_IN: Joi.string().default('7d'),
  JWT_SECRET: Joi.string().min(8).required(),
  SEED_ADMIN_PASSWORD: Joi.string().min(8).optional().allow(''),
  PORT: Joi.number().port().default(3001),
  PAYMENTS_PROVIDER: Joi.string()
    .valid('manual', 'simulated', 'wompi', 'mercadopago')
    .default('manual'),
  PAYMENTS_SIMULATION_ENABLED: Joi.boolean()
    .truthy('true')
    .falsy('false')
    .default(false),
  PAYMENTS_WEBHOOK_SECRET: Joi.string().optional().allow(''),
  WOMPI_PUBLIC_KEY: Joi.string().optional().allow(''),
  WOMPI_PRIVATE_KEY: Joi.string().optional().allow(''),
  WOMPI_INTEGRITY_SECRET: Joi.string().optional().allow(''),
  WOMPI_EVENTS_SECRET: Joi.string().optional().allow(''),
  MERCADOPAGO_ACCESS_TOKEN: Joi.string().optional().allow(''),
  MERCADOPAGO_WEBHOOK_SECRET: Joi.string().optional().allow(''),
});
