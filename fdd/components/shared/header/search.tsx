import { getAllCategories } from '@/lib/actions/product.actions';
import SearchForm from './search-form';

const Search = async () => {
    const categories = await getAllCategories();
    return <SearchForm categories={categories.map(({ category }) => category)} />;
}
 
export default Search;
