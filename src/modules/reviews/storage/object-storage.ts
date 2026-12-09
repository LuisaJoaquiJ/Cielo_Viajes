export interface StoredObject {
  key: string;
  url: string;
}

export interface ObjectStorage {
  save(input: { buffer: Buffer; contentType: string }): Promise<StoredObject>;
  delete(key: string): Promise<void>;
  /** Ruta local si este driver guarda en disco. null si el archivo vive en otro servicio. */
  resolveLocalPath(fileName: string): string | null;
}
