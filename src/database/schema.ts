export const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS utilisateurs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  mot_de_passe TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'Technicien',
  actif INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS techniciens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL,
  telephone TEXT,
  email TEXT,
  specialite TEXT,
  role TEXT NOT NULL DEFAULT 'Technicien'
);

CREATE TABLE IF NOT EXISTS equipements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL,
  code_inventaire TEXT UNIQUE,
  categorie TEXT NOT NULL,
  marque TEXT,
  modele TEXT,
  numero_serie TEXT,
  adresse_ip TEXT,
  adresse_mac TEXT,
  localisation TEXT,
  service_utilisateur TEXT,
  utilisateur_affecte TEXT,
  date_installation TEXT,
  statut TEXT NOT NULL DEFAULT 'En stock',
  description TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS interventions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  equipement_id INTEGER,
  technicien_id INTEGER,
  date_intervention TEXT NOT NULL,
  type_intervention TEXT NOT NULL,
  description_probleme TEXT,
  diagnostic TEXT,
  actions_effectuees TEXT,
  resultat TEXT,
  statut TEXT NOT NULL DEFAULT 'En attente',
  latitude REAL,
  longitude REAL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (equipement_id) REFERENCES equipements(id) ON DELETE SET NULL,
  FOREIGN KEY (technicien_id) REFERENCES techniciens(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS maintenance_planifiee (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  equipement_id INTEGER NOT NULL,
  technicien_id INTEGER,
  date_prevue TEXT NOT NULL,
  type_maintenance TEXT NOT NULL,
  commentaire TEXT,
  statut TEXT NOT NULL DEFAULT 'À venir',
  notification_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (equipement_id) REFERENCES equipements(id) ON DELETE CASCADE,
  FOREIGN KEY (technicien_id) REFERENCES techniciens(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS demandes_equipements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero_demande TEXT NOT NULL UNIQUE,
  demandeur_id INTEGER,
  date_demande TEXT NOT NULL,
  service_demandeur TEXT,
  motif TEXT,
  priorite TEXT NOT NULL DEFAULT 'Normale',
  commentaire TEXT,
  statut TEXT NOT NULL DEFAULT 'Brouillon',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (demandeur_id) REFERENCES techniciens(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS lignes_demande_equipement (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  demande_id INTEGER NOT NULL,
  designation TEXT NOT NULL,
  categorie TEXT,
  caracteristiques TEXT,
  quantite_demandee INTEGER NOT NULL DEFAULT 1,
  quantite_approuvee INTEGER NOT NULL DEFAULT 0,
  quantite_recue INTEGER NOT NULL DEFAULT 0,
  destinataire_prevu TEXT,
  justification TEXT,
  observations TEXT,
  FOREIGN KEY (demande_id) REFERENCES demandes_equipements(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS receptions_logistiques (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  demande_id INTEGER NOT NULL,
  numero_reception TEXT NOT NULL UNIQUE,
  date_reception TEXT NOT NULL,
  receptionnaire_id INTEGER,
  observations TEXT,
  statut TEXT NOT NULL DEFAULT 'Partielle',
  FOREIGN KEY (demande_id) REFERENCES demandes_equipements(id) ON DELETE CASCADE,
  FOREIGN KEY (receptionnaire_id) REFERENCES techniciens(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS lignes_reception (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reception_id INTEGER NOT NULL,
  ligne_demande_id INTEGER,
  equipement_id INTEGER,
  quantite_recue INTEGER NOT NULL,
  etat_reception TEXT,
  observations TEXT,
  FOREIGN KEY (reception_id) REFERENCES receptions_logistiques(id) ON DELETE CASCADE,
  FOREIGN KEY (ligne_demande_id) REFERENCES lignes_demande_equipement(id) ON DELETE SET NULL,
  FOREIGN KEY (equipement_id) REFERENCES equipements(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS accuses_reception (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero_document TEXT NOT NULL UNIQUE,
  date_remise TEXT NOT NULL,
  destinataire_nom TEXT NOT NULL,
  destinataire_service TEXT,
  destinataire_fonction TEXT,
  technicien_id INTEGER,
  declaration_reception TEXT,
  signature_destinataire_path TEXT,
  signature_technicien_path TEXT,
  pdf_path TEXT,
  observations TEXT,
  statut TEXT NOT NULL DEFAULT 'Brouillon',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (technicien_id) REFERENCES techniciens(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS lignes_accuse_reception (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  accuse_id INTEGER NOT NULL,
  equipement_id INTEGER,
  designation TEXT NOT NULL,
  code_inventaire TEXT,
  numero_serie TEXT,
  quantite INTEGER NOT NULL DEFAULT 1,
  etat_remise TEXT,
  accessoires TEXT,
  observations TEXT,
  FOREIGN KEY (accuse_id) REFERENCES accuses_reception(id) ON DELETE CASCADE,
  FOREIGN KEY (equipement_id) REFERENCES equipements(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS pieces_jointes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  intervention_id INTEGER NOT NULL,
  type_fichier TEXT,
  chemin_fichier TEXT NOT NULL,
  nom_fichier TEXT,
  date_creation TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (intervention_id) REFERENCES interventions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS medias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL,
  entity_id INTEGER NOT NULL,
  media_type TEXT NOT NULL,
  chemin TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_equipements_statut ON equipements(statut);
CREATE INDEX IF NOT EXISTS idx_interventions_statut ON interventions(statut);
CREATE INDEX IF NOT EXISTS idx_maintenance_date ON maintenance_planifiee(date_prevue);
CREATE INDEX IF NOT EXISTS idx_demande_statut ON demandes_equipements(statut);
`;
