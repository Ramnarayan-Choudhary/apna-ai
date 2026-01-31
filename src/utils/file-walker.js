import fs from 'fs';
import path from 'path';

/**
 * Recursively walks a directory and returns a list of file paths.
 * @param {string} dir - The directory to walk.
 * @param {string[]} extensions - List of file extensions to include (e.g., ['.js', '.md', '.json']).
 * @param {string[]} ignoreDirs - List of directory names to ignore.
 * @returns {string[]} - List of absolute file paths.
 */
export function walkDir(dir, extensions = ['.js', '.md', '.json'], ignoreDirs = ['node_modules', '.git', 'dist', 'coverage']) {
    let results = [];
    const list = fs.readdirSync(dir);

    list.forEach(file => {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);

        if (stat && stat.isDirectory()) {
            if (!ignoreDirs.includes(file)) {
                results = results.concat(walkDir(filePath, extensions, ignoreDirs));
            }
        } else {
            const ext = path.extname(file);
            if (extensions.includes(ext)) {
                results.push(filePath);
            }
        }
    });

    return results;
}
