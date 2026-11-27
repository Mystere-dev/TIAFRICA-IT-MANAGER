# Guide de dépannage - TIAFRICA IT Manager

## Problèmes courants et solutions

### 1. **Erreurs de navigation / expo-router**
**Symptômes** : 
- Erreurs dans `useStore.js` ou `expo-router`
- Impossible d'accéder aux menus
- Application qui plante au démarrage

**Solutions** :
```bash
# 1. Nettoyer le cache
npm run start:clean

# 2. Réinstaller les dépendances
npm run clean

# 3. Vérifier la santé du projet
npm run doctor

# 4. Démarrer avec le script amélioré
npm start
```

### 2. **Problèmes de responsive design**
**Symptômes** :
- Interface non adaptée aux mobiles
- Éléments qui débordent de l'écran
- Texte trop petit/grand

**Solutions appliquées** :
- ✅ Section "hero" du dashboard maintenant responsive
- ✅ Formulaire d'intervention avec défilement vertical
- ✅ Menu "Plus" avec meilleure accessibilité tactile

### 3. **Problèmes de défilement dans les formulaires**
**Symptômes** :
- Formulaire trop long sans ascenseur
- Impossible de voir tous les champs

**Solutions appliquées** :
- ✅ Ajout de `ScrollView` avec défilement vertical
- ✅ Hauteur maximale pour les formulaires
- ✅ Padding amélioré pour le contenu

### 4. **Bugs d'accès aux menus**
**Symptômes** :
- Menu "Plus" qui ne s'ouvre pas
- Boutons non cliquables
- Navigation bloquée

**Solutions appliquées** :
- ✅ Ajout de `z-index` pour le menu déroulant
- ✅ Ajout de `hitSlop` pour améliorer la zone cliquable
- ✅ Meilleure gestion des états d'ouverture/fermeture

## Commandes utiles

```bash
# Démarrer l'application (script amélioré)
npm start

# Démarrer pour une plateforme spécifique
npm run android
npm run ios  
npm run web

# Nettoyer et réinstaller
npm run clean

# Vérifier les problèmes
npm run doctor
npm run lint

# Nettoyer le cache Expo
npm run start:clean
```

## Structure des corrections appliquées

### Fichiers modifiés :

1. **`src/app/tabs/index.tsx`** - Correction responsive design
   - Styles mobiles pour la section hero
   - Adaptation du layout pour petits écrans
   - Redimensionnement des éléments

2. **`src/app/tabs/interventions.tsx`** - Correction défilement
   - Ajout de `ScrollView` pour les formulaires longs
   - Hauteur maximale avec défilement
   - Meilleure organisation du contenu

3. **`src/components/navigation/app-tabs.tsx`** - Correction navigation
   - Amélioration du menu "Plus"
   - Meilleure accessibilité tactile
   - Correction des problèmes de z-index

4. **`src/app/_layout.tsx`** - Gestion d'erreurs
   - Capture des erreurs expo-router
   - Messages d'erreur plus clairs
   - Meilleure gestion du démarrage

5. **Configuration** - Améliorations système
   - Script de démarrage amélioré
   - Configuration Metro optimisée
   - Scripts npm utiles

## Pour tester les corrections

1. **Sur mobile** :
   - Vérifiez que la section "TIAFRICA · CENTRE DE PILOTAGE" s'affiche correctement
   - Testez le menu "Plus" pour accéder aux autres onglets
   - Ouvrez un formulaire d'intervention et vérifiez le défilement

2. **Sur web** :
   - Redimensionnez la fenêtre pour tester le responsive
   - Vérifiez que tous les menus sont accessibles
   - Testez les formulaires avec beaucoup de contenu

## Support supplémentaire

Si les problèmes persistent :

1. **Vérifiez les logs** : Regardez la console pour les erreurs spécifiques
2. **Redémarrez** : Parfois un redémarrage complet résout les problèmes
3. **Mettez à jour** : Assurez-vous d'avoir les dernières versions des outils
4. **Consultez la documentation** : [Expo Documentation](https://docs.expo.dev/)

---

**Dernière mise à jour** : Corrections appliquées pour les problèmes de responsive design, défilement et navigation.