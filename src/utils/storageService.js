import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { updateProfile } from 'firebase/auth';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, storage } from '../firebase/firebaseConfig';

const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB in bytes

/**
 * Uploads a profile picture for a given user, validates mime type and file size,
 * stores the file in Firebase Storage, updates Firebase Auth, and updates the Firestore user record.
 * 
 * @param {string} userId - The Firebase user UID
 * @param {File} file - Browser File object
 * @returns {Promise<{ downloadURL: string, storagePath: string }>}
 */
export async function uploadProfilePicture(userId, file) {
  if (!userId) {
    throw new Error('User identifier (userId) is required to upload profile picture.');
  }

  if (!file) {
    throw new Error('No image file selected.');
  }

  // 1. Sanitize file formats (accept only image/png, image/jpeg, image/webp)
  const normalizedType = (file.type || '').toLowerCase();
  if (!ALLOWED_MIME_TYPES.includes(normalizedType)) {
    throw new Error('Invalid file format. Please upload a PNG, JPEG, or WEBP image.');
  }

  // 2. Validate file size (under 5MB)
  if (file.size > MAX_FILE_SIZE) {
    throw new Error('File size exceeds the 5MB limit. Please choose a smaller photo.');
  }

  // 3. Store file in Firebase Storage under /profile_pictures/{userId}/{Date.now()}_avatar.jpg
  const extension = normalizedType === 'image/png' ? 'png' : normalizedType === 'image/webp' ? 'webp' : 'jpg';
  const storagePath = `profile_pictures/${userId}/${Date.now()}_avatar.${extension}`;
  const storageReference = ref(storage, storagePath);

  const metadata = {
    contentType: normalizedType,
    customMetadata: {
      uploadedBy: userId,
      uploadedAt: new Date().toISOString(),
    },
  };

  const uploadSnapshot = await uploadBytes(storageReference, file, metadata);
  const downloadURL = await getDownloadURL(uploadSnapshot.ref);

  // 4. Update Firebase Auth user photoURL if active session matches
  if (auth.currentUser && auth.currentUser.uid === userId) {
    try {
      await updateProfile(auth.currentUser, { photoURL: downloadURL });
    } catch (authErr) {
      console.warn('[storageService] Failed to update auth profile photoURL:', authErr);
    }
  }

  // 5. Update Firestore user document
  try {
    const userDocRef = doc(db, 'users', userId);
    await updateDoc(userDocRef, {
      photoURL: downloadURL,
      updatedAt: serverTimestamp(),
    });
  } catch (firestoreErr) {
    console.error('[storageService] Failed to update users doc photoURL:', firestoreErr);
    throw new Error('Image uploaded to storage but failed to update user profile in database.');
  }

  return {
    downloadURL,
    storagePath,
  };
}

