// Chrome runtime messaging hook

import type { Message, MessageResponse } from '../../types/messages.ts'

/**
 * Send a message to the background service worker.
 */
export async function sendMessage<T>(message: Message): Promise<T> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response: MessageResponse<T>) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
        return
      }
      if (!response.success) {
        reject(new Error(response.error || 'Unknown error'))
        return
      }
      resolve(response.data as T)
    })
  })
}
