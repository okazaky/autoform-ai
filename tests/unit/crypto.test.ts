import { describe, it, expect } from 'vitest'
import {
  deriveKey,
  encrypt,
  decrypt,
  hashPassword,
  generateSalt,
  encryptWithPassword,
  decryptWithPassword,
} from '../../src/background/crypto.ts'

describe('crypto', () => {
  describe('generateSalt', () => {
    it('should generate a 16-byte salt', () => {
      const salt = generateSalt()
      expect(salt).toBeInstanceOf(Uint8Array)
      expect(salt.length).toBe(16)
    })

    it('should generate unique salts', () => {
      const salt1 = generateSalt()
      const salt2 = generateSalt()
      expect(salt1).not.toEqual(salt2)
    })
  })

  describe('deriveKey', () => {
    it('should derive a CryptoKey from password and salt', async () => {
      const salt = generateSalt()
      const key = await deriveKey('DUMMY_MASTER_PASSWORD', salt)
      expect(key).toBeDefined()
      expect(key.type).toBe('secret')
      expect(key.algorithm).toMatchObject({ name: 'AES-GCM', length: 256 })
    })

    it('should derive the same key from the same password and salt', async () => {
      const salt = generateSalt()
      const key1 = await deriveKey('DUMMY_PASSWORD_SHARED', salt)
      const key2 = await deriveKey('DUMMY_PASSWORD_SHARED', salt)

      // Encrypt with key1, decrypt with key2 to verify they match
      const encrypted = await encrypt('test data', key1)
      const decrypted = await decrypt(encrypted, key2)
      expect(decrypted).toBe('test data')
    })

    it('should derive different keys from different passwords', async () => {
      const salt = generateSalt()
      const key1 = await deriveKey('DUMMY_PASSWORD_ONE', salt)
      const key2 = await deriveKey('DUMMY_PASSWORD_TWO', salt)

      const encrypted = await encrypt('test data', key1)
      await expect(decrypt(encrypted, key2)).rejects.toThrow()
    })
  })

  describe('encrypt / decrypt', () => {
    it('should encrypt and decrypt string data', async () => {
      const salt = generateSalt()
      const key = await deriveKey('DUMMY_MASTER_PASSWORD', salt)
      const plaintext = 'Hello, World!'

      const encrypted = await encrypt(plaintext, key)
      expect(encrypted.ciphertext).toBeTruthy()
      expect(encrypted.iv).toBeTruthy()
      expect(encrypted.salt).toBeTruthy()

      const decrypted = await decrypt(encrypted, key)
      expect(decrypted).toBe(plaintext)
    })

    it('should encrypt and decrypt JSON data', async () => {
      const salt = generateSalt()
      const key = await deriveKey('DUMMY_MASTER_PASSWORD', salt)
      const data = { name: '[REDACTED_FULL_NAME]', email: '[REDACTED_EMAIL]' }
      const plaintext = JSON.stringify(data)

      const encrypted = await encrypt(plaintext, key)
      const decrypted = await decrypt(encrypted, key)
      expect(JSON.parse(decrypted)).toEqual(data)
    })

    it('should encrypt and decrypt Japanese text', async () => {
      const salt = generateSalt()
      const key = await deriveKey('DUMMY_MASTER_PASSWORD', salt)
      const plaintext = 'こんにちは世界！日本語テスト。'

      const encrypted = await encrypt(plaintext, key)
      const decrypted = await decrypt(encrypted, key)
      expect(decrypted).toBe(plaintext)
    })

    it('should produce different ciphertexts for the same plaintext', async () => {
      const salt = generateSalt()
      const key = await deriveKey('DUMMY_MASTER_PASSWORD', salt)
      const plaintext = 'same data'

      const encrypted1 = await encrypt(plaintext, key)
      const encrypted2 = await encrypt(plaintext, key)
      expect(encrypted1.ciphertext).not.toBe(encrypted2.ciphertext)
    })

    it('should fail to decrypt with wrong key', async () => {
      const salt = generateSalt()
      const key1 = await deriveKey('DUMMY_PASSWORD_CORRECT', salt)
      const key2 = await deriveKey('DUMMY_PASSWORD_WRONG', generateSalt())

      const encrypted = await encrypt('secret', key1)
      await expect(decrypt(encrypted, key2)).rejects.toThrow()
    })

    it('should handle empty string', async () => {
      const salt = generateSalt()
      const key = await deriveKey('DUMMY_MASTER_PASSWORD', salt)

      const encrypted = await encrypt('', key)
      const decrypted = await decrypt(encrypted, key)
      expect(decrypted).toBe('')
    })

    it('should handle large data', async () => {
      const salt = generateSalt()
      const key = await deriveKey('DUMMY_MASTER_PASSWORD', salt)
      const plaintext = 'a'.repeat(100_000)

      const encrypted = await encrypt(plaintext, key)
      const decrypted = await decrypt(encrypted, key)
      expect(decrypted).toBe(plaintext)
    })
  })

  describe('hashPassword', () => {
    it('should produce a consistent hash', async () => {
      const hash1 = await hashPassword('test')
      const hash2 = await hashPassword('test')
      expect(hash1).toBe(hash2)
    })

    it('should produce different hashes for different passwords', async () => {
      const hash1 = await hashPassword('DUMMY_PASSWORD_ONE')
      const hash2 = await hashPassword('DUMMY_PASSWORD_TWO')
      expect(hash1).not.toBe(hash2)
    })

    it('should return a base64 string', async () => {
      const hash = await hashPassword('test')
      expect(typeof hash).toBe('string')
      expect(hash.length).toBeGreaterThan(0)
      // base64 characters only
      expect(hash).toMatch(/^[A-Za-z0-9+/=]+$/)
    })
  })

  describe('encrypt / decrypt - tamper detection', () => {
    it('should fail to decrypt tampered ciphertext', async () => {
      const salt = generateSalt()
      const key = await deriveKey('DUMMY_MASTER_PASSWORD', salt)
      const encrypted = await encrypt('secret data', key)

      const tampered = {
        ...encrypted,
        ciphertext: encrypted.ciphertext.slice(0, -4) + 'XXXX',
      }
      await expect(decrypt(tampered, key)).rejects.toThrow()
    })

    it('should fail to decrypt with tampered IV', async () => {
      const salt = generateSalt()
      const key = await deriveKey('DUMMY_MASTER_PASSWORD', salt)
      const encrypted = await encrypt('secret data', key)

      const tampered = {
        ...encrypted,
        iv: encrypted.iv.slice(0, -2) + 'XX',
      }
      await expect(decrypt(tampered, key)).rejects.toThrow()
    })
  })

  describe('deriveKey - edge cases', () => {
    it('should handle empty password', async () => {
      const salt = generateSalt()
      const key = await deriveKey('', salt)
      expect(key).toBeDefined()

      const encrypted = await encrypt('data', key)
      const decrypted = await decrypt(encrypted, key)
      expect(decrypted).toBe('data')
    })

    it('should handle password with special characters and emoji', async () => {
      const salt = generateSalt()
      const key = await deriveKey('DUMMY_COMPLEX_PASSWORD', salt)
      expect(key).toBeDefined()

      const encrypted = await encrypt('secret', key)
      const decrypted = await decrypt(encrypted, key)
      expect(decrypted).toBe('secret')
    })
  })

  describe('encryptWithPassword / decryptWithPassword', () => {
    it('should encrypt and decrypt with password directly', async () => {
      const credential = 'DUMMY_MASTER_CREDENTIAL'
      const plaintext = '{"name":"test","value":"data"}'

      const encrypted = await encryptWithPassword(plaintext, credential)
      const decrypted = await decryptWithPassword(encrypted, credential)
      expect(decrypted).toBe(plaintext)
    })

    it('should fail with wrong password', async () => {
      const encrypted = await encryptWithPassword('secret', 'correct')
      await expect(
        decryptWithPassword(encrypted, 'wrong'),
      ).rejects.toThrow()
    })
  })
})
