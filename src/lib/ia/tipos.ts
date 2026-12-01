import { type ProveedorIAId } from '../analisis'
import { type MomentoDia } from '../trazo'

export interface EntradaAnalisis {
  imagenConTrazo: Blob
  textoForma: string
  ubicacionTexto?: string
  momentoDia?: MomentoDia | ''
}

export interface ProveedorIA {
  readonly id: ProveedorIAId
  readonly modelo: string
  analizar(entrada: EntradaAnalisis): Promise<unknown>
}
