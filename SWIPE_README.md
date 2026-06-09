# Swipe Integration Setup Guide

This guide explains how to configure and use the Swipe (getswipe.in) automated fee reminder and invoicing system.

## 1. Database Migration
Run the SQL migration script located at `migrations/20260609_swipe_integration.sql` in your Supabase SQL Editor. This will add the required fields (`fee_category`, `swipe_invoice_id`, `partial_amount`) to the `payments` table and create the `payment_reminders_log` table for idempotency.

## 2. Swipe API Configuration
1. Login to your Swipe dashboard.
2. Go to **Settings > Integrations > API Integration**.
3. Click **Generate API Token**.
4. Copy the API Token and add it to your `backend/.env` file:
   ```env
   SWIPE_API_KEY=your_swipe_api_key_here
   SWIPE_API_URL=https://app.getswipe.in/api/partner/v1/doc
   ```

## 3. Webhook Setup
1. In your Swipe dashboard, configure the webhook URL to point to your backend endpoint:
   `https://<your-backend-url>/api/webhook/swipe`
2. Ensure Swipe sends POST requests on **Payment Success** events.

## 4. How it Works
- **Cron Job:** Runs daily at 9:00 AM IST (3:30 AM UTC). It checks for payments due in exactly 7 days, 1 day, today, or 3 days ago.
- **Invoice Creation:** If a payment needs a reminder but doesn't have a `swipe_invoice_id` yet, the system auto-generates one via the Swipe API.
- **Reminders:** The system logs the reminder in `payment_reminders_log` to ensure it only sends once per interval per payment.
- **Webhook Updates:** When a parent pays via the Swipe link, Swipe sends a webhook to our server. The `/api/webhook/swipe` route intercepts this and marks the payment as `PAID` in our database.
