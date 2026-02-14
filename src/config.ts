import { Vault } from 'obsidian';
import * as yaml from 'js-yaml';
import { Environment } from './main';

// Defines the structure of the YAML configuration file
interface ConfigFile {
    environments: Environment[];
}

export class ConfigManager {
    private environments: Environment[] = [];

    /**
     * Loads and parses the configuration file from the vault.
     * @param vault The Obsidian Vault instance.
     * @param configFilePath The path to the YAML configuration file.
     */
    async load(vault: Vault, configFilePath: string): Promise<void> {
        try {
            const configFileContent = await vault.adapter.read(configFilePath);
            const config = yaml.load(configFileContent) as ConfigFile;
            
            if (config && Array.isArray(config.environments)) {
                this.environments = config.environments;
                console.log('Successfully loaded environments:', this.environments.map(e => e.name));
            } else {
                this.environments = [];
                console.error('Configuration file is invalid or does not contain an environments array.');
            }
        } catch (e) {
            this.environments = [];
            console.error(`Failed to load or parse configuration file at ${configFilePath}:`, e);
        }
    }

    /**
     * Returns the configuration for a specific environment.
     * @param name The name of the environment to retrieve.
     */
    getEnvironment(name: string): Environment | undefined {
        return this.environments.find(env => env.name === name);
    }

    /**
     * Returns all loaded environments.
     */
    getEnvironments(): Environment[] {
        return this.environments;
    }
}
