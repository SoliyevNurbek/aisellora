import { ResourceManager } from "../../../components/resource-manager";

export default function ProductsPage() {
  return (
    <ResourceManager
      title="Products"
      endpoint="/products"
      initialState={{
        name: "",
        category: "",
        brand: "",
        color: "",
        size: "",
        price: 0,
        description: "",
        benefit: "Kundalik foydalanish uchun qulay va amaliy variant.",
        sellingPoints: [
          "Kundalik foydalanish uchun qulay",
          "Narx va sifat muvozanati yaxshi",
          "Mijozlar ko'p so'raydigan turdan",
        ],
        attributes: {},
        stockStatus: "in_stock",
        imageUrl: "",
        tags: [],
        bestseller: false,
        discount: false,
      }}
      fields={[
        { key: "name", label: "Name" },
        { key: "category", label: "Category" },
        { key: "brand", label: "Brand" },
        { key: "color", label: "Color" },
        { key: "size", label: "Size" },
        { key: "price", label: "Price", type: "number" },
        { key: "description", label: "Description", type: "textarea" },
        { key: "benefit", label: "Main benefit", type: "textarea" },
        { key: "sellingPoints", label: "Selling points", type: "array" },
        { key: "attributes", label: "Attributes", type: "json" },
        { key: "stockStatus", label: "Stock status" },
        { key: "imageUrl", label: "Image URL" },
        { key: "tags", label: "Tags", type: "array" },
        { key: "bestseller", label: "Bestseller", type: "checkbox" },
        { key: "discount", label: "Discount", type: "checkbox" },
      ]}
    />
  );
}
