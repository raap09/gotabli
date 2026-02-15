
-- Add stripe_price_id to addon_definitions
ALTER TABLE public.addon_definitions ADD COLUMN stripe_price_id text;

-- Update existing addons with their Stripe price IDs
UPDATE public.addon_definitions SET stripe_price_id = 'price_1T16BYKDw4ViRg4xCsZbPmzf' WHERE slug = 'atendimento-automatizado';
UPDATE public.addon_definitions SET stripe_price_id = 'price_1T16BmKDw4ViRg4xiBzhC9JP' WHERE slug = 'otimizacao-preditiva';
UPDATE public.addon_definitions SET stripe_price_id = 'price_1T16BzKDw4ViRg4xfzJ3QZbu' WHERE slug = 'marketing-retencao';
UPDATE public.addon_definitions SET stripe_price_id = 'price_1T16CIKDw4ViRg4x1fxZlKtc' WHERE slug = 'inteligencia-financeira';

-- Add stripe_customer_id and stripe_subscription_id to subscriptions
ALTER TABLE public.subscriptions ADD COLUMN stripe_customer_id text;
ALTER TABLE public.subscriptions ADD COLUMN stripe_subscription_id text;

-- Add stripe_subscription_id to restaurant_addons
ALTER TABLE public.restaurant_addons ADD COLUMN stripe_subscription_id text;
