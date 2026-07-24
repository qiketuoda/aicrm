// src/contexts/AIAssistantContext.tsx
import React, { createContext, useContext, useState, ReactNode } from 'react';
import EnhancedAIAssistant from '../components/AIAssistant/EnhancedAIAssistant';

interface AIAssistantContextType {
  showEnhancedAI: boolean;
  openEnhancedAI: () => void;
  closeEnhancedAI: () => void;
}

const AIAssistantContext = createContext<AIAssistantContextType | undefined>(undefined);

export const AIAssistantProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [showEnhancedAI, setShowEnhancedAI] = useState(false);

  const openEnhancedAI = () => setShowEnhancedAI(true);
  const closeEnhancedAI = () => setShowEnhancedAI(false);

  return (
    <AIAssistantContext.Provider value={{ 
      showEnhancedAI, 
      openEnhancedAI, 
      closeEnhancedAI 
    }}>
      {children}
      <EnhancedAIAssistant 
        visible={showEnhancedAI} 
        onClose={closeEnhancedAI} 
      />
    </AIAssistantContext.Provider>
  );
};

export const useAIAssistant = () => {
  const context = useContext(AIAssistantContext);
  if (!context) {
    throw new Error('useAIAssistant must be used within an AIAssistantProvider');
  }
  return context;
};