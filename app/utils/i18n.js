// @flow
import { loadJSON } from 'utils/storage';
import { defaultSettings } from 'modules/settings';

let settings = loadJSON('budgetapp-settings', defaultSettings);

const frenchTranslations = {
  'Budget Agenda': 'Agenda Budget',
  'Your agenda and budget': 'Votre agenda et votre budget',
  Agenda: 'Agenda',
  Reports: 'Rapports',
  Settings: 'Paramètres',
  'Main navigation': 'Navigation principale',
  'Previous month': 'Mois précédent',
  'Next month': 'Mois suivant',
  'Previous week': 'Semaine précédente',
  'Next week': 'Semaine suivante',
  'Previous year': 'Année précédente',
  'Next year': 'Année suivante',
  'Money in': 'Entrées',
  'Money out': 'Sorties',
  'Remaining balance': 'Solde restant',
  Envelopes: 'Enveloppes',
  'Set a monthly limit for each category.': 'Définissez un plafond mensuel pour chaque catégorie.',
  'Fixed monthly items': 'Éléments fixes mensuels',
  'Recurring income and expenses': 'Revenus et dépenses récurrents',
  'Specific transactions': 'Opérations spécifiques',
  'One-off income and expenses': 'Revenus et dépenses ponctuels',
  'Weekly expenses': 'Dépenses de la semaine',
  "Add or review this week's entries": 'Ajoutez ou consultez les opérations de cette semaine',
  'Appointments and reminders for this month.': 'Rendez-vous et rappels de ce mois.',
  Transactions: 'Opérations',
  'Select a row to edit it.': 'Sélectionnez une ligne pour la modifier.',
  entry: 'entrée',
  entries: 'entrées',
  'No transactions yet': 'Aucune opération pour le moment',
  'Add your first income or expense below.': 'Ajoutez votre première entrée ou dépense ci-dessous.',
  Category: 'Catégorie',
  Description: 'Description',
  Amount: 'Montant',
  'Click to edit': 'Cliquez pour modifier',
  'No date': 'Sans date',
  'Fixed monthly': 'Mensuel fixe',
  Specific: 'Spécifique',
  'What is this for?': 'À quoi cela correspond-il ?',
  Date: 'Date',
  Add: 'Ajouter',
  Update: 'Modifier',
  Cancel: 'Annuler',
  Delete: 'Supprimer',
  'You must provide a value': 'Vous devez saisir un montant',
  Insights: 'Analyses',
  'See where your money comes from and goes.': 'Visualisez l’origine et l’utilisation de votre argent.',
  'Inflow vs Outflow': 'Entrées vs sorties',
  'Spending by Category': 'Dépenses par catégorie',
  'Monthly limit': 'Plafond mensuel',
  'No limit set': 'Aucun plafond',
  left: 'restant',
  Spent: 'Dépensé',
  'No appointments this month.': 'Aucun rendez-vous ce mois-ci.',
  Appointment: 'Rendez-vous',
  'Appointment title': 'Titre du rendez-vous',
  'Appointment date': 'Date du rendez-vous',
  'Appointment time': 'Heure du rendez-vous',
  at: 'à',
  'Choose your default locale and currency.': 'Choisissez votre langue, votre devise et vos formats régionaux.',
  Language: 'Langue',
  Currency: 'Devise',
  Locale: 'Régional',
  Timezone: 'Fuseau horaire',
  French: 'Français',
  English: 'Anglais',
  Euro: 'Euro',
  'US dollar': 'Dollar américain',
  'British pound': 'Livre sterling',
  'France (fr-FR)': 'France (fr-FR)',
  'United States (en-US)': 'États-Unis (en-US)',
  'United Kingdom (en-GB)': 'Royaume-Uni (en-GB)',
  'Changes are saved automatically in this browser.':
    'Les modifications sont enregistrées automatiquement dans ce navigateur.',
  'monthly limit': 'plafond mensuel',
  'Total Inflow': 'Total des entrées',
  'Total Outflow': 'Total des sorties',
  'Working Balance': 'Solde disponible',
  'Sorry, something went wrong.': 'Désolé, une erreur est survenue.',
  'We are working on it and will fix it as soon as possible.':
    'Nous travaillons sur le problème et le corrigerons dès que possible.',
  Star: 'Étoile',
  Fork: 'Fourche',
  'Unable to load this section.': 'Impossible de charger cette section.',
  Retry: 'Réessayer',
};

export function setI18nSettings(newSettings: Object): void {
  settings = { ...defaultSettings, ...newSettings };
}

export function getI18nSettings(): Object {
  return settings;
}

export function t(text: string): string {
  if (settings.language === 'en') return text;
  return frenchTranslations[text] || text;
}
