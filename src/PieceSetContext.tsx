import { createContext, useContext } from 'react';
import type { PieceSetId } from './boardConfig';

export const PieceSetContext = createContext<PieceSetId>('classic');

export function usePieceSet(): PieceSetId {
  return useContext(PieceSetContext);
}
