/**
 * Filesystem port interface - abstracts file operations
 */
export interface IFileSystem {
  /** Read file contents as string */
  readFile(path: string): Promise<string>;

  /** Write string contents to file */
  writeFile(path: string, content: string): Promise<void>;

  /** Check if file or directory exists */
  exists(path: string): Promise<boolean>;

  /** Create directory recursively */
  mkdir(path: string): Promise<void>;

  /** List directory contents */
  readdir(path: string): Promise<string[]>;

  /** Delete file or directory */
  remove(path: string): Promise<void>;

  /** Get file stats */
  stat(path: string): Promise<FileStat>;
}

export interface FileStat {
  isFile: boolean;
  isDirectory: boolean;
  size: number;
  mtime: Date;
}
