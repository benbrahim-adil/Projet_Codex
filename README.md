# SchoolPay (MVP)
SaaS simple pour ecoles: login admin, dashboard, gestion eleves, suivi paiements, rappels parents.
Stack: Next.js (App Router) + Supabase + Tailwind.

## 1) Supabase (base de donnees)
- Creez un projet Supabase
- Ouvrez le SQL Editor et executez `supabase/schema.sql`
- Dans Authentication, creez un utilisateur (Email/Password)

## 2) Variables d'environnement
Copiez `.env.example` vers `.env.local` et remplissez:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Optionnel (SMS via Twilio):
- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_FROM_NUMBER`

## 3) Lancer en local
```bash
cd schoolpay
npm run dev
```
Puis ouvrez `http://localhost:3000/login`.

## 4) Onboarding multi-ecoles
- Apres login, allez sur `/settings`
- Si votre compte n'est pas associe, creez votre ecole depuis l'UI (cela remplit `schools` + `school_users`)

## Pages
- `/login`
- `/dashboard`
- `/students`, `/students/add`, `/students/[id]/edit`
- `/payments`
- `/settings`

## Paiements par mois
- Le selecteur de mois est present sur Dashboard, Eleves et Paiements.
- Le mois filtre la periode de facturation (colonne `payments.billing_month`), independamment de la date de paiement (`payment_date`).
- Le statut Paye/En retard est calcule a partir des paiements du mois selectionne.
- Le bouton "Marquer paye" encaisse automatiquement le reste a payer pour le mois selectionne.

## Rappels parents
Le bouton "Envoyer rappel" envoie:
- Twilio si configure
- Sinon un log console (mode mock) pour garder le MVP utilisable sans provider

Pour eviter les doublons et rendre le suivi visible, l'app enregistre les rappels dans la table `reminders` (par eleve et par mois).

Si vous aviez deja execute `schema.sql` avant cette mise a jour, re-executez `supabase/schema.sql` pour appliquer les evolutions (colonne `payments.billing_month` + table `reminders`). C'est idempotent et ne supprime pas vos donnees.
