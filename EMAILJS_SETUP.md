# EmailJS Setup Guide

This guide will help you set up EmailJS to handle contact form submissions directly to your email.

## What is EmailJS?

EmailJS is a service that allows you to send emails directly from your frontend without needing a backend server. It's free, easy to set up, and perfect for portfolio websites.

## Step-by-Step Setup

### 1. Create an EmailJS Account

1. Go to [https://emailjs.com](https://emailjs.com)
2. Click "Sign Up" and create a free account
3. Verify your email

### 2. Get Your Public Key

1. Log in to your EmailJS dashboard
2. Go to **Account** → **API Keys**
3. Copy your **Public Key**
4. Add it to your `.env.local` file:
   ```
   NEXT_PUBLIC_EMAILJS_PUBLIC_KEY=your_public_key_here
   ```

### 3. Create an Email Service

1. In the dashboard, go to **Email Services** or **Services**
2. Click **Create New Service**
3. Choose your email provider:
   - **Gmail** (recommended)
   - **Outlook**
   - **Yahoo**
   - **SendGrid**
   - etc.
4. Follow the setup instructions for your provider
5. Copy your **Service ID** after creation
6. Add it to `.env.local`:
   ```
   NEXT_PUBLIC_EMAILJS_SERVICE_ID=your_service_id_here
   ```

### 4. Create an Email Template

1. Go to **Email Templates** in the dashboard
2. Click **Create New Template**
3. Customize your template. Use these variables that the Contact form will send:
   - `{{from_name}}` - Visitor's name
   - `{{from_email}}` - Visitor's email
   - `{{message}}` - Message content
   - `{{to_email}}` - Your email address

**Example Template:**
```html
<h2>New Message from {{from_name}}</h2>
<p><strong>Email:</strong> {{from_email}}</p>
<p><strong>Message:</strong></p>
<p>{{message}}</p>
```

4. Save the template
5. Copy your **Template ID** from the template settings
6. Add it to `.env.local`:
   ```
   NEXT_PUBLIC_EMAILJS_TEMPLATE_ID=your_template_id_here
   ```

### 5. Complete Your .env.local

Your `.env.local` file should now look like:
```
NEXT_PUBLIC_EMAILJS_PUBLIC_KEY=abc123...
NEXT_PUBLIC_EMAILJS_SERVICE_ID=gmail_xyz...
NEXT_PUBLIC_EMAILJS_TEMPLATE_ID=template_abc123...
```

## Testing

1. Run your development server:
   ```bash
   npm run dev
   ```

2. Navigate to the Contact section of your portfolio

3. Fill out the form and click "Send Message"

4. Check your email - you should receive the message!

## Troubleshooting

### "Failed to send message" Error

- Check that all environment variables are correct
- Ensure your email service is properly connected in EmailJS
- Check the EmailJS dashboard for any service errors

### Email not arriving

- Check your spam folder
- Ensure your email service (Gmail, etc.) is verified in EmailJS
- Verify your template ID is correct

### Environment variables not loading

- Restart your development server after updating `.env.local`
- Make sure the file is named `.env.local` (not `.env`)
- Ensure variables start with `NEXT_PUBLIC_` for client-side access

## Security Notes

- The `NEXT_PUBLIC_` prefix means these keys are exposed in the browser (this is fine - they're meant to be public)
- EmailJS handles rate limiting and spam protection
- No backend needed - your data goes directly to your email

## Deployment

When deploying to production (Vercel, Netlify, etc.):

1. Add the environment variables to your hosting platform's environment settings:
   - `NEXT_PUBLIC_EMAILJS_PUBLIC_KEY`
   - `NEXT_PUBLIC_EMAILJS_SERVICE_ID`
   - `NEXT_PUBLIC_EMAILJS_TEMPLATE_ID`

2. Deploy normally - the emails will work on the live site

## Next Steps

Your contact form is now live! Visitors can reach you directly through your portfolio.

For more info, visit [EmailJS Documentation](https://www.emailjs.com/docs/)
