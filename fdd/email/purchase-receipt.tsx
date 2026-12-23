import { variationLabel } from '@/lib/product-styles';
import sampleData from '@/db/sample-data';
import { formatCurrency } from '@/lib/utils';
import { APP_NAME } from '@/lib/constants';
type OrderInformationProps = {
  order: OrderOriginal;
}
import type { OrderOriginal } from '@/types';
import {
  Body, Column,
  Container, Head,
  Font, Heading, Html,
  Img, Preview,
  Row, Section,
  Text
} from '@react-email/components';
import 'dotenv/config'; // May have to delete
const fontFamily = 'Montserrat, Arial, sans-serif';
const dateFormatter = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
});
export default function PurchaseReceiptEmail ({ order }: { order: OrderOriginal }) {
  return (
    <Html>
      <Preview>View order receipt</Preview>
      <Head>
        <Font
          fontFamily="Montserrat"
          fallbackFontFamily={['Arial', 'sans-serif']}
          webFont={{
            url: 'https://cdn.jsdelivr.net/npm/@fontsource/montserrat@5/files/montserrat-latin-400-normal.woff2',
            format: 'woff2',
          }}
          fontWeight={400}
          fontStyle="normal"
        />
      </Head>
      <Body className="bg-white" style={{ fontFamily }}>
        <Container className="max-w-xl" style={{ fontFamily }}>
          <Heading style={{ fontFamily, fontWeight: 400 }}>
            {APP_NAME}: Receipt
          </Heading>
          
          <Section>
            <Row>
              <Column>
              <Text className="mb-0 mr-4 text-gray-500 whitespace-nowrap text-nowrap">
                Order ID
              </Text>
              <Text className="mt-0 mr-4">{order.id.toString()}</Text>
              </Column>
              <Column>
              <Text className="mb-0 mr-4 text-gray-500 whitespace-nowrap text-nowrap">
                Purchase Date
              </Text>
              <Text className="mt-0 mr-4">{dateFormatter.format(order.createdAt)}</Text>
              </Column>
              <Column>
              <Text className="mb-0 mr-4 text-gray-500 whitespace-nowrap text-nowrap">
                Price Paid
              </Text>
              <Text className="mt-0 mr-4">{formatCurrency(order.totalPrice)}</Text>
              </Column>
              
            </Row>
          </Section>
          <Section className="border border-solid border-gray-500 rounded-lg p-4 md:p-6 my-4">
          {order.orderitems.map((item) =>(
            <Row key={item.productId} className='mt-8'>
              <Column className="w-20">
              <Img width='80' alt={item.name} src={item.image.startsWith('/') ? 
                `${process.env.NEXT_PUBLIC_SERVER_URL}${item.image}` 
                : item.image} />
              </Column>
              <Column className="align-top">
              {item.name} x {item.qty}
              {(item.styleNumber || item.color) && (
                <Text style={{ margin: '4px 0 0', fontSize: '12px', color: '#666' }}>
                  {variationLabel(item)}
                </Text>
              )}
              </Column>
              <Column align='right' className='align-top'>
              {formatCurrency(item.price)}
              </Column>

            </Row>
          ))}
          {[
            {name: 'Items', price: order.itemsPrice},
            {name: 'Tax', price: order.taxPrice},
            {name: 'Shipping', price: order.shippingPrice},
            {name: 'Total', price: order.totalPrice},
          ].map(({name,price}) =>(
            <Row key={name} className='py-1'>
              <Column align='right'>{name}:</Column>
              <Column align='right' width={70} className="align-top">
                <Text className="m-0">{formatCurrency(price)}</Text>
              </Column>
            </Row>
          ))}
          </Section>
        </Container>

      </Body>
    </Html>
  );
};

PurchaseReceiptEmail.PreviewProps = {
  order: {
    id: '550e8400-e29b-41d4-a716-446655440000',
    userId: '123',
    user: {
      name: 'John Doe',
      email: 'test@test.com'
    },
    paymentMethod: 'Stripe',
    shippingAddress: {
      fullName: 'John Doe',
      streetAddress: '123 Main St',
      city: 'Anytown',
      state: 'CA',
      postalCode: '12345',
      country: 'USA'
    },
    createdAt: new Date(),
    totalPrice: '100',
    taxPrice: '10',
    shippingPrice: '5',
    itemsPrice: '85',
    orderitems: sampleData.products.map((x) => ({
      name: x.name,
      orderId: '123',
      productId: '123',
      slug: x.slug,
      qty: x.stock,
      image: x.images[0],
      price: x.price.toString()
    })),
    isDelivered: true,
    deliveredAt: new Date(),
    isPaid: true,
    paidAt: new Date(),
    paymentResult: {
      id: '123',
      status: 'succeeded',
      pricePaid: '100',
      email_address: 'test@test.com'
    }
  }
} satisfies OrderInformationProps;

