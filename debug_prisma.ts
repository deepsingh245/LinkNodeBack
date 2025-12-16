import { prisma } from './src/prisma';

console.log('Instantiating PrismaClient...');
try {
    async function main() {
        console.log('Connecting...');
        await prisma.$connect();
        console.log('Connected!');
        await prisma.$disconnect();
    }

    main().catch(e => {
        console.error('Connection failed:', e);
        process.exit(1);
    });
} catch (e: any) {
    console.error('ERROR MESSAGE START');
    console.error(e.message);
    console.error('ERROR MESSAGE END');
}
