import { getAllCategories } from '@/lib/actions/product.actions';
import AdvertiserBanner from '@/components/advertiser-banner';
import { isFootwearCategory, isCollection, type Collection } from '@/lib/collection';
import SearchPanel from './search-panel';
import PromotionCarousel from '@/components/shared/promotion-carousel';
import { loadResults } from './results';

// Some supplier categories use generic names for watch and jewelry accessories.
const departments = [
    {
        name: 'Watches',
        matches: /watch|wearable|smart wristband|^Diamond Marketplace$|^Interior Parts$/i,
    },
    {
        name: 'Jewelry',
        matches: /jewel|bracelet|bangle|brooch|charm|earring|\brings?\b|necklace|pendant|gemstone|k-gold|^Home Office Storage$|^Tools Storage$|^Sports Accessories$|^Storage Bags & Cases & Boxes$/i,
    },
];

const mensDepartments = [
    { name: 'Footwear', matches: /shoe|boots|sandals|slippers|flats/i },
    { name: 'Socks & Accessories', matches: /socks|accessories|ties/i },
    { name: 'Underwear & Sleepwear', matches: /boxers|long johns|sleep|pajama|robes/i },
    { name: 'Clothing', matches: /.*/ },
];

const womensDepartments = [
    { name: 'Footwear', matches: /shoe|boots|sandals|slippers|flats|pumps/i },
    { name: 'Dresses & Skirts', matches: /dress|skirt/i },
    { name: 'Tops & Outerwear', matches: /shirts|tops|camis|vests|sweaters|hoodies|jackets?|trench|blazers|wool/i },
    { name: 'Pants, Shorts & Sets', matches: /pants|jeans|shorts|leggings|rompers|suits & sets/i },
    { name: 'Swimwear', matches: /bikini|cover-ups|piece suits/i },
    { name: 'Intimates & Sleepwear', matches: /bras|panties|intimates|sleep/i },
    { name: 'Jewelry & Watches', matches: /jewelry|necklace|watches/i },
    { name: 'Hair & Wigs', matches: /hair|wigs|pre-colored/i },
    { name: 'Socks & Accessories', matches: /socks|gloves|hats|backpacks|masks/i },
    { name: 'Other Clothing', matches: /.*/ },
];

const collectionDepartments = {
    Men: mensDepartments,
    Women: womensDepartments,
    Kids: [
        { name: 'Footwear', matches: /shoes?|first walkers/i },
        { name: 'Dresses', matches: /dresses/i },
        { name: 'Baby Clothing', matches: /^baby (rompers|pants|outerwear)$/i },
        { name: 'Clothing & Swimwear', matches: /clothing sets|tops|swimwear/i },
        { name: 'Socks & Accessories', matches: /socks|accessories|helmets/i },
        { name: 'Other', matches: /.*/ },
    ],
} satisfies Record<Collection, typeof departments>;

type DepartmentSection = (typeof departments)[number];

const alphabetical = (a: string, b: string) => a.localeCompare(b, undefined, {
    sensitivity: 'base',
    numeric: true,
});

const ignoredCategoryWords = new Set(['and', 'for', 'of', 'the', 'to', 'with']);

function categoryWords(label: string) {
    return new Set((label.match(/[A-Za-z0-9]+/g) ?? [])
        .map(word => word.toLowerCase())
        .filter(word => word.length > 1 && !ignoredCategoryWords.has(word)));
}

function groupRepeatedOtherWords(labels: string[]) {
    const words = new Map<string, Set<string>>();
    for (const label of labels) {
        for (const word of categoryWords(label)) {
            if (!words.has(word)) words.set(word, new Set());
            words.get(word)!.add(label);
        }
    }

    const assigned = new Set<string>();
    const groups: { name: string; labels: string[] }[] = [];
    const candidates = [...words.entries()]
        .filter(([, matches]) => matches.size >= 2)
        .sort(([a, aMatches], [b, bMatches]) => bMatches.size - aMatches.size || alphabetical(a, b));

    for (const [word, matches] of candidates) {
        const remaining = [...matches].filter(label => !assigned.has(label));
        if (remaining.length < 2) continue;
        remaining.forEach(label => assigned.add(label));
        groups.push({
            name: word.charAt(0).toUpperCase() + word.slice(1),
            labels: remaining.sort(alphabetical),
        });
    }

    const ungrouped = labels.filter(label => !assigned.has(label)).sort(alphabetical);
    if (ungrouped.length) groups.push({ name: 'Other', labels: ungrouped });
    return groups;
}

function groupCategories(categories: string[], sections: DepartmentSection[]) {
    const grouped = new Map<string, string[]>(sections.map(({ name }) => [name, []]));
    const fallbackName = 'Other';

    for (const category of categories) {
        const section = sections.find(({ matches }) => matches.test(category));
        const name = section?.name ?? fallbackName;
        if (!grouped.has(name)) grouped.set(name, []);
        grouped.get(name)!.push(category);
    }

    const otherLabels = grouped.get(fallbackName) ?? [];
    grouped.delete(fallbackName);

    return [
        ...grouped.entries(),
        ...groupRepeatedOtherWords(otherLabels).map(({ name, labels }) => [name, labels] as const),
    ]
        .filter(([, labels]) => labels.length)
        .sort(([a], [b]) => alphabetical(a, b))
        .map(([name, labels]) => ({
            name,
            labels: labels.sort(alphabetical),
        }));
}

export async function generateMetadata(props:{
    searchParams: Promise<{
        q:string;
        category:string;
        price:string;
        rating:string;
    }>
}) {
    const {
        q='all',
        category='all',
        price='all',
        rating='all'
    } = await props.searchParams;
    const isQuerySet = q && q !== 'all' && q.trim() !== '';
    const isCategorySet = category && category !== 'all' && category.trim() !== '';
    const isPriceSet = price && price !== 'all' && price.trim() !== '';
    const isRatingSet = rating && rating !== 'all' && rating.trim() !== '';
    if(isQuerySet || isCategorySet || isPriceSet || isRatingSet){
        return {
            title: `Search ${isQuerySet ? q : ''}
            ${isCategorySet ? ': Category  ' + category : ''}
            ${isPriceSet ? ' priced ' + price : ''}
            ${isRatingSet ? ' with rating ' + rating : ''}`
        }
    }else{

    }return {
        title: "Search Products"
    }
    
}

const SearchPage = async (props:{
    searchParams: Promise<{
        q?: string;
        category?: string;
        price?: string;
        rating?: string;
        sort?: string;
        mix?: string;
        color?: string;
        style?: string;
        gender?: string;
        page?: string;
    }>
}) => {
    const {
        q = 'all',
        category = 'all',
        price = 'all',
        rating = 'all',
        sort = 'mixed',
        mix,
        color = 'all',
        style = 'all',
        gender = 'all',
        page = '1'
    } = await props.searchParams;

    const initial = {
        query: q, category, color, style, gender, sort,
        price: /^\d+-\d+$/.test(price) ? price : 'all',
        rating: /^[1-5]$/.test(rating) ? rating : 'all',
        page: Math.max(1, Math.floor(Number(page)) || 1),
        mixSeed: typeof mix === 'string' && mix.length <= 64 && mix || crypto.randomUUID(),
    };
    const [results, catalog] = await Promise.all([loadResults(initial), isFootwearCategory(category) ? [] : getAllCategories(gender)]);
    const categories = catalog.map(item => item.category).sort(alphabetical);
    const sections = isCollection(gender) ? collectionDepartments[gender] : departments;
    const groups = groupCategories(categories, sections);

    return (
        
    <div>
      <AdvertiserBanner tier="Diamond" placement="search-top" className="mb-8" />
      <AdvertiserBanner tier="Platinum" placement="search-top" className="mb-8" />
      <AdvertiserBanner tier="Silver" className="mb-8" />
      <SearchPanel key={JSON.stringify(initial)} initial={initial} results={results} groups={groups}>
        <AdvertiserBanner tier="Gold" placement="search-sidebar" className="mt-8 w-full md:sticky md:top-4" />
      </SearchPanel>
      <PromotionCarousel />
    </div>)
}

export default SearchPage;
