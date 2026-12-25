from .views import SavedAddressList, DeleteSavedAddress
from .views import CancelOrder
from .views import MyOrders
from .views import register_user
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)
from .views import CreateOrder
from django.urls import path
from .views import RestaurantList, FoodItemList

urlpatterns = [
    path('orders/<int:order_id>/cancel/', CancelOrder.as_view()),
    path('register/', register_user),
path('login/', TokenObtainPairView.as_view()),
path('token/refresh/', TokenRefreshView.as_view()),
    path('orders/', CreateOrder.as_view()),
    path('restaurants/', RestaurantList.as_view()),
    path('fooditems/', FoodItemList.as_view()),
    path('my-orders/', MyOrders.as_view()),
    path('addresses/', SavedAddressList.as_view()),
path('addresses/<int:pk>/', DeleteSavedAddress.as_view()),
]