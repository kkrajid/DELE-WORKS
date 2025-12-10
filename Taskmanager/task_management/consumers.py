import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from asgiref.sync import sync_to_async
from .services import DashboardService
from django.contrib.auth import get_user_model
from knox.models import AuthToken
from knox.crypto import hash_token
from urllib.parse import parse_qs
from django.utils import timezone
from django.core.serializers.json import DjangoJSONEncoder
from .serializers import LoginAttemptSerializer

User = get_user_model()

class DashboardConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        try:
            query_string = self.scope['query_string'].decode()
            params = parse_qs(query_string)
            token_key = params.get('token', [None])[0]
            
            # Parse Dates
            self.start_date = params.get('start_date', [None])[0]
            self.end_date = params.get('end_date', [None])[0]
            
            print(f"WS Connect: Received token_key: {token_key}")

            if token_key:
                # Knox Token Validation
                self.user = await self.get_user_from_token(token_key)
                print(f"WS Connect: Resolved user from token: {self.user}")
            else:
                self.user = self.scope.get('user')
                print(f"WS Connect: Resolved user from scope: {self.user}")

            if not self.user or not self.user.is_authenticated:
                print("WS Connect: User not authenticated, closing.")
                await self.close()
                return

            print("WS Connect: Accepting connection")
            await self.accept()
            print("WS Connect: Sending dashboard data")
            await self.send_dashboard_data()
        except Exception as e:
            print(f"WebSocket Connection Error: {e}")
            await self.close()
            
    async def disconnect(self, close_code):
        pass

    async def receive(self, text_data):
        text_data_json = json.loads(text_data)
        action = text_data_json.get('action')
        
        if action == 'refresh':
            await self.send_dashboard_data()
        elif action == 'update_filters':
            self.start_date = text_data_json.get('start_date')
            self.end_date = text_data_json.get('end_date')
            await self.send_dashboard_data()

    async def send_dashboard_data(self):
        try:
            data = await sync_to_async(DashboardService.get_dashboard_data)(
                self.user,
                self.start_date,
                self.end_date
            )
            
            # Serialize the data correctly (manually handling Model objects)
            serialized_data = await self._serialize_data(data)
            
            await self.send(text_data=json.dumps({
                'type': 'dashboard_data',
                'data': serialized_data
            }, cls=DjangoJSONEncoder))
        except Exception as e:
            print(f"Error in send_dashboard_data: {e}")
            await self.send(text_data=json.dumps({
                'error': str(e)
            }))

    @sync_to_async
    def _serialize_data(self, data):
        # Manually serialize the only field that contains model instances
        if 'recent_login_attempts' in data:
            data['recent_login_attempts'] = LoginAttemptSerializer(
                instance=data['recent_login_attempts'], 
                many=True
            ).data
        return data

    @database_sync_to_async
    def get_user_from_token(self, token_key):
        try:
            digest = hash_token(token_key)
            auth_token = AuthToken.objects.filter(
                digest=digest, 
                expiry__gt=timezone.now()
            ).first()
            if auth_token and auth_token.user:
                return auth_token.user
            return None
        except Exception as e:
            print(f"Token validation error: {e}")
            return None
