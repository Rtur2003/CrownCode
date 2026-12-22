import React, { useState } from 'react'
import { CommandBlock } from '@/components/UI/CommandBlock'
import { CLIENTS, COMMANDS, type ClientId } from '@/data/fl-mcp-release'
import styles from '@/styles/pages/fl-mcp-stage.module.css'

interface ClientCommandProps {
  heading: string
  text: string
  copy: string
  copied: string
}

/** Pick an AI client, get the line that registers FL-MCP with it. */
export const ClientCommand: React.FC<ClientCommandProps> = ({ heading, text, copy, copied }) => {
  const [client, setClient] = useState<ClientId>('claude-desktop')
  return (
    <fieldset className={styles.clients}>
      <legend>{heading}</legend>
      <p>{text}</p>
      <div className={styles.clientList}>
        {CLIENTS.map(([id, name]) => (
          <label key={id} className={styles.client}>
            <input type="radio" name="fl-mcp-client" value={id} checked={client === id} onChange={() => setClient(id)} />
            <span>{name}</span>
          </label>
        ))}
      </div>
      <CommandBlock lines={[COMMANDS.config(client)]} label={CLIENTS.find(([id]) => id === client)?.[1] ?? client} copy={copy} copied={copied} />
    </fieldset>
  )
}

export default ClientCommand
