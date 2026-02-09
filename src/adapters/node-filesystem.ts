import { readFile, writeFile, mkdir, readdir, rm, stat } from 'fs/promises';
import { existsSync } from 'fs';
import type { IFileSystem, FileStat } from '../ports/filesystem.js';

export class NodeFileSystem implements IFileSystem {
  async readFile(path: string): Promise<string> {
    return readFile(path, 'utf-8');
  }

  async writeFile(path: string, content: string): Promise<void> {
    await writeFile(path, content, 'utf-8');
  }

  async exists(path: string): Promise<boolean> {
    return existsSync(path);
  }

  async mkdir(path: string): Promise<void> {
    await mkdir(path, { recursive: true });
  }

  async readdir(path: string): Promise<string[]> {
    return readdir(path);
  }

  async remove(path: string): Promise<void> {
    await rm(path, { recursive: true, force: true });
  }

  async stat(path: string): Promise<FileStat> {
    const s = await stat(path);
    return {
      isFile: s.isFile(),
      isDirectory: s.isDirectory(),
      size: s.size,
      mtime: s.mtime,
    };
  }
}
