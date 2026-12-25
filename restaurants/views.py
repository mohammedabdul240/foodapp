from rest_framework.permissions import IsAuthenticated
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status
from .serializers import RegisterSerializer
from rest_framework import generics
from .serializers import OrderSerializer
from .models import Restaurant, FoodItem, Order
from .serializers import RestaurantSerializer, FoodItemSerializer


class RestaurantList(generics.ListAPIView):
    queryset = Restaurant.objects.all()
    serializer_class = RestaurantSerializer


class FoodItemList(generics.ListAPIView):
    queryset = FoodItem.objects.all()
    serializer_class = FoodItemSerializer
class CreateOrder(generics.CreateAPIView):
    serializer_class = OrderSerializer
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):
        from decimal import Decimal
        from rest_framework.exceptions import ValidationError

        items = serializer.validated_data.get('items')
        total = Decimal('0.00')
        verified_items = []

        if not isinstance(items, list) or not items:
            raise ValidationError("Cart is empty or invalid.")

        for item in items:
            if not isinstance(item, dict):
                raise ValidationError("Invalid food item.")

            food_id = item.get('id')
            quantity = item.get('quantity')

            if type(quantity) is not int or not 1 <= quantity <= 100:
                raise ValidationError("Invalid quantity.")

            if type(food_id) is not int or food_id <= 0:
                raise ValidationError("Invalid food ID.")

            try:
                food = FoodItem.objects.get(id=food_id)
            except FoodItem.DoesNotExist:
                raise ValidationError("Food item not found.")

            total += food.price * quantity

            verified_items.append({
                'id': food.id,
                'name': food.name,
                'price': str(food.price),
                'quantity': quantity,
                'image_url': food.image_url,
                'restaurant': food.restaurant_id
            })

        serializer.save(
            user=self.request.user,
            items=verified_items,
            total=total
        )
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status
from .serializers import RegisterSerializer


@api_view(['POST'])
@permission_classes([AllowAny])
def register_user(request):
    serializer = RegisterSerializer(data=request.data)

    if serializer.is_valid():
        serializer.save()
        return Response(
            {"message": "Registration successful"},
            status=status.HTTP_201_CREATED
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )
class MyOrders(generics.ListAPIView):
    serializer_class = OrderSerializer
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Order.objects.filter(
            user=self.request.user
        ).order_by('-created_at')

from rest_framework.views import APIView

class CancelOrder(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request, order_id):
        orders = Order.objects.filter(
            id=order_id,
            user=request.user
        )

        if not orders.exists():
            return Response(
                {"error": "Order not found"},
                status=404
            )

        updated = orders.filter(
            status__in=["Pending", "Confirmed"]
        ).update(status="Cancelled")

        if not updated:
            return Response(
                {"error": "Order cannot be cancelled"},
                status=400
            )

        return Response(
            {"message": "Order cancelled successfully"}
        )

from .models import SavedAddress
from .serializers import SavedAddressSerializer


class SavedAddressList(generics.ListCreateAPIView):
    serializer_class = SavedAddressSerializer
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return SavedAddress.objects.filter(
            user=self.request.user
        ).order_by('-created_at')

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class DeleteSavedAddress(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = SavedAddressSerializer
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return SavedAddress.objects.filter(
            user=self.request.user
        )