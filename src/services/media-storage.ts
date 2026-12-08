import { Directory, File, Paths } from 'expo-file-system';

export async function persistMedia(uri: string, type: 'photo' | 'audio') {
  const source = new File(uri);
  if (!source.exists) {
    throw new Error('Le fichier média temporaire est introuvable.');
  }

  const directory = new Directory(Paths.document, 'tiafrica-media', type);
  directory.create({ intermediates: true, idempotent: true });

  const extension = uri.split(/[?#]/)[0].match(/\.([a-zA-Z0-9]{2,5})$/)?.[1]?.toLowerCase();
  const fallbackExtension = type === 'photo' ? 'jpg' : 'm4a';
  const destination = new File(
    directory,
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension ?? fallbackExtension}`
  );
  await source.copy(destination);
  if (!destination.exists) {
    throw new Error('La copie du média dans le stockage local a échoué.');
  }
  return destination.uri;
}
