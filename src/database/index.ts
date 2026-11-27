import * as SQLite from 'expo-sqlite';
import { SCHEMA } from './schema';

const DATABASE_NAME = 'tiafrica_it_manager.db';
let database: SQLite.SQLiteDatabase | null = null;
let initialization: Promise<void> | null = null;

export function getDatabase(): SQLite.SQLiteDatabase {
  if (!database) {
    throw new Error('La base de données n’est pas encore initialisée.');
  }
  return database;
}

export function initDatabase(): Promise<void> {
  if (!initialization) {
    initialization = (async () => {
      const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
      await db.execAsync(SCHEMA);
      seedDatabase(db);
      database = db;
    })().catch((error: unknown) => {
      initialization = null;
      throw error;
    });
  }
  return initialization;
}

export function seedDatabase(db: SQLite.SQLiteDatabase) {
  db.withTransactionSync(() => {
    const accounts = [
      ['Administrateur TIAFRICA', 'admin@tiafrica.com', 'admin123', 'Administrateur'],
      ['John Kabasele', 'john@tiafrica.com', 'tia123', 'Technicien'],
      ['Jonatha Ilunga', 'jonatha@tiafrica.com', 'tia123', 'Technicien'],
      ['Joel Kabongo', 'joel@tiafrica.com', 'tia123', 'Technicien'],
    ];
    for (const account of accounts) {
      db.runSync(
        'INSERT OR IGNORE INTO utilisateurs (nom, email, mot_de_passe, role) VALUES (?, ?, ?, ?)',
        account
      );
    }

    const count = db.getFirstSync<{ count: number }>('SELECT COUNT(*) AS count FROM equipements');
    if (count?.count) return;

    db.runSync(
      'INSERT INTO techniciens (nom, telephone, email, specialite, role) VALUES (?, ?, ?, ?, ?)',
      ['Joseph Mwamba', '+243 000 000 001', 'j.mwamba@tiafrica.example', 'Réseaux', 'Responsable IT']
    );
    db.runSync(
      'INSERT INTO techniciens (nom, telephone, email, specialite, role) VALUES (?, ?, ?, ?, ?)',
      ['Alice Nkulu', '+243 000 000 002', 'a.nkulu@tiafrica.example', 'Support utilisateur', 'Technicienne']
    );
    db.runSync(
      `INSERT INTO equipements (nom, code_inventaire, categorie, marque, modele, numero_serie, adresse_ip, localisation, statut, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['Ordinateur comptabilité', 'TIA-PC-001', 'Ordinateur fixe', 'Dell', 'OptiPlex 7010', 'DL-PC-001', '192.168.10.21', 'Service Comptabilité', 'Opérationnel', 'Poste bureautique démonstration']
    );
    db.runSync(
      `INSERT INTO equipements (nom, code_inventaire, categorie, marque, modele, localisation, statut)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['Imprimante Finances', 'TIA-IMP-001', 'Imprimante', 'HP', 'LaserJet Pro', 'Service Finances', 'En maintenance']
    );
    db.runSync(
      `INSERT INTO equipements (nom, code_inventaire, categorie, marque, modele, adresse_ip, localisation, statut)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ['Switch étage 2', 'TIA-SW-001', 'Switch', 'Cisco', 'CBS350', '192.168.10.2', 'Salle serveur', 'Opérationnel']
    );

    const technician = db.getFirstSync<{ id: number }>('SELECT id FROM techniciens ORDER BY id LIMIT 1');
    const computer = db.getFirstSync<{ id: number }>("SELECT id FROM equipements WHERE code_inventaire = 'TIA-PC-001'");
    const printer = db.getFirstSync<{ id: number }>("SELECT id FROM equipements WHERE code_inventaire = 'TIA-IMP-001'");

    if (computer) {
      db.runSync(
        `INSERT INTO interventions (equipement_id, technicien_id, date_intervention, type_intervention, description_probleme, actions_effectuees, statut)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [computer.id, technician?.id ?? null, new Date().toISOString(), 'Maintenance préventive', 'Contrôle périodique', 'Mise à jour système et nettoyage', 'Terminée']
      );
    }
    if (printer) {
      db.runSync(
        `INSERT INTO maintenance_planifiee (equipement_id, technicien_id, date_prevue, type_maintenance, commentaire, statut)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [printer.id, technician?.id ?? null, new Date(Date.now() + 86400000 * 3).toISOString(), 'Maintenance préventive', 'Contrôle des rouleaux et nettoyage', 'À venir']
      );
    }

    db.runSync(
      `INSERT INTO demandes_equipements (numero_demande, demandeur_id, date_demande, service_demandeur, motif, priorite, commentaire, statut)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [`DEM-${new Date().getFullYear()}-001`, technician?.id ?? null, new Date().toISOString(), 'Marketing', 'Équipement de nouveaux collaborateurs', 'Haute', 'Scénario de démonstration - données fictives', 'Soumise à la logistique']
    );
    const request = db.getFirstSync<{ id: number }>(
      'SELECT id FROM demandes_equipements WHERE numero_demande = ?',
      [`DEM-${new Date().getFullYear()}-001`]
    );
    if (request) {
      db.runSync(
        `INSERT INTO lignes_demande_equipement (demande_id, designation, categorie, caracteristiques, quantite_demandee, quantite_approuvee, quantite_recue, destinataire_prevu, justification)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [request.id, 'Ordinateurs portables', 'Ordinateur portable', '16 Go RAM, SSD 512 Go', 2, 2, 0, 'Service Marketing', 'Équipement de deux nouveaux collaborateurs']
      );
    }
  });
}
