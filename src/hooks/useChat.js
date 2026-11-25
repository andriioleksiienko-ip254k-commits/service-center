import { useContext } from 'react'
import { ChatContext } from '../context/ChatContext.js'

export default function useChat() {
  const chat = useContext(ChatContext)

  if (chat === null) {
    throw new Error('useChat must be used within ChatProvider')
  }

  return chat
}
