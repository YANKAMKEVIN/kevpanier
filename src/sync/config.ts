/**
 * Base Firebase du foyer (Realtime Database, offre gratuite « Spark »).
 * Seule l'adresse de la base est utile : l'appli lui parle directement (REST + flux
 * d'événements), sans le SDK Firebase, pour rester légère sur le téléphone.
 * Rien de secret ici : ce sont les règles de la base (docs/PARTAGE.md) qui la protègent.
 * `null` masquerait le partage en direct (appli entièrement locale).
 */
export const DATABASE_URL: string | null = 'https://kevfamille-880cb-default-rtdb.europe-west1.firebasedatabase.app';

/** Dossier propre à cette appli dans la base (Foyer et Panier partagent le même projet). */
export const COLLECTION = 'panier';
