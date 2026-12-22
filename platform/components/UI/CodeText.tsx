import React from 'react'

/** Text from the locale files, with the parts between backticks set as code. */
export const CodeText: React.FC<{ children: string }> = ({ children }) => (
  <>{children.split('`').map((part, index) => (index % 2 === 1 ? <code key={index}>{part}</code> : part))}</>
)

export default CodeText
