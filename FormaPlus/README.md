# 🎓 FormaPlus – Plateforme de Formations en Ligne

> Plateforme complète de vente et gestion de formations en ligne similaire à Systeme.io – avec CPF, paiement fractionné Stripe/Alma, espace apprenant, quiz, rendez-vous formateurs et panneau d'administration sécurisé.

---

## ✅ Fonctionnalités implémentées

### 🌐 Landing Page (`index.html`)
- Hero section avec statistiques animées
- Catalogue de formations chargé depuis l'API
- Filtres par catégorie (Marketing, Management, Informatique, Finance)
- Section avantages CPF, témoignages, modes de paiement
- Footer complet, responsive mobile

### 🔐 Authentification (`auth.html`)
- Connexion avec vérification en base de données
- Inscription avec validation des champs, force du mot de passe
- Gestion CPF à l'inscription (numéro de sécurité sociale)
- Information sur la rétractation 14 jours à l'inscription
- Comptes de démonstration pré-remplis
- Redirection automatique selon rôle (admin → admin.html, user → dashboard.html)
- Sessions persistées dans localStorage

### 📊 Tableau de bord Étudiant (`dashboard.html`)
- Vue d'ensemble : formations, progression, certificats, solde CPF
- **Mes formations** : accès direct avec progression par module
- **Visionneuse de cours** : sidebar modules, lecture vidéo, PDF, quiz
- **Quiz interactif** : timer, questions QCM, correction détaillée, score
- **Rendez-vous** : calendrier, prise de RDV avec formateur (type, date, durée)
- **Documents** : upload de fichiers, catégories, suivi statut validation
- **Paiements** : historique des transactions
- **CPF** : solde, formations éligibles, guide en 4 étapes
- **Profil** : édition informations personnelles
- **Rétractation** : gestion du droit de rétractation 14 jours par formation
- Notifications en temps réel avec badge compteur

### 📖 Page Formation (`course.html`)
- Hero avec toutes les informations (prix, durée, niveau, formateur)
- Programme des modules avec types (vidéo/quiz/PDF/live)
- Profil formateur, avis et notes
- **Système de paiement modal complet** :
  - Stripe : comptant, 3x ou 4x
  - Alma : 2x, 3x ou 4x sans frais
  - CPF : dossier avec n° sécurité sociale
- Inscription automatisée → enrollment en base + notification

### 🛡️ Panneau Administration (`admin.html`)
- Accès sécurisé (rôle admin obligatoire)
- **Vue d'ensemble** : KPIs, graphiques Chart.js (inscriptions, méthodes paiement)
- **Utilisateurs** : liste, recherche, filtres, édition, activation/désactivation
- **Formations** : CRUD complet, publication/dépublication
- **Inscriptions** : validation, annulation, filtres par statut
- **Paiements** : historique détaillé, méthodes, plans de paiement
- **Rendez-vous** : confirmation, modification avec lien réunion
- **Documents** : validation/refus avec notification automatique
- **Dossiers CPF** : suivi des demandes, validation avec notification
- **Rétractations** : liste des demandes, traitement remboursement, alertes J-3

### 💰 Paiement Stripe / Alma
- Sélection de méthode avec aperçu des montants
- Paiement 1x, 2x, 3x ou 4x selon prestataire
- CPF : formulaire dossier avec guide
- Enregistrement en base (table `payments` + `enrollments`)
- Notification de confirmation

### ⏪ Rétractation 14 jours
- Calcul automatique de la date limite à l'inscription
- Widget sur le dashboard étudiant avec compte à rebours
- Page dédiée avec statut par formation
- Traitement côté admin avec remboursement et notification
- Alertes J-3 dans le panel admin

### 📋 Gestion CPF
- Champ CPF à l'inscription et dans le profil
- Solde affiché dans le dashboard
- Formations éligibles marquées avec code RS/RNCP
- Dossier CPF dédié dans l'admin
- Processus en 4 étapes expliqué

---

## 📂 Structure des fichiers

```
index.html          → Landing page
auth.html           → Connexion / Inscription
dashboard.html      → Espace étudiant (toutes fonctionnalités)
course.html         → Détail formation + paiement
admin.html          → Panneau administration sécurisé

css/
  main.css          → Styles globaux, composants, responsive
  auth.css          → Styles page authentification
  dashboard.css     → Styles tableau de bord
  course.css        → Styles page formation
  admin.css         → Styles panneau admin

js/
  main.js           → Landing page (chargement formations, compteurs)
  auth.js           → Connexion, inscription, validation
  dashboard.js      → Dashboard étudiant complet
  course.js         → Page formation et paiement
  admin.js          → Panneau administrateur complet
```

---

## 🗄️ Tables de données

| Table | Description |
|-------|-------------|
| `users` | Comptes utilisateurs (étudiant, formateur, admin) |
| `courses` | Catalogue de formations avec infos CPF |
| `modules` | Modules de chaque formation |
| `quiz` | Quiz avec questions JSON |
| `quiz_attempts` | Résultats des quiz par utilisateur |
| `enrollments` | Inscriptions avec rétractation et progression |
| `progress` | Progression par module |
| `appointments` | Rendez-vous formateur/étudiant |
| `documents` | Documents déposés avec statut validation |
| `payments` | Transactions Stripe/Alma/CPF |
| `notifications` | Notifications in-app |

---

## 🔗 URLs principales

| URL | Description |
|-----|-------------|
| `index.html` | Page d'accueil et catalogue |
| `auth.html` | Connexion |
| `auth.html#register` | Inscription |
| `dashboard.html` | Espace étudiant |
| `course.html?id=<id>` | Détail d'une formation |
| `admin.html` | Panel admin (rôle admin requis) |

---

## 👤 Comptes de démonstration

| Rôle | Email | Mot de passe |
|------|-------|-------------|
| 🛡️ Admin | admin@formaplus.fr | admin2024 |
| 🎓 Formateur | formateur@formaplus.fr | trainer2024 |
| 👤 Étudiant | demo@formaplus.fr | demo2024 |

---

## 🚧 Prochaines étapes recommandées

- [ ] Intégration réelle Stripe (Stripe.js + webhooks)
- [ ] Intégration réelle Alma (SDK Alma)
- [ ] Envoi d'emails (confirmation, rappels) via service tiers
- [ ] Génération de certificats PDF
- [ ] Système de live/visioconférence intégré
- [ ] Module de blog/articles
- [ ] Système d'affiliation
- [ ] Application mobile (PWA)
- [ ] Export comptable (factures PDF, relevé CPF)
- [ ] Intégration MonCompteFormation API
- [ ] Messagerie interne formateur/étudiant
