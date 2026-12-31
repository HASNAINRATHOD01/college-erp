import mimetypes
import os
from django.http import FileResponse, Http404, HttpResponse
from rest_framework import viewsets, permissions
from users.permissions import IsAdmin
from .serializers import TimetableSerializer, TimetableImageSerializer
from rest_framework.decorators import api_view, permission_classes, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework import status
from .models import Timetable, TimetableImage


class TimetableViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing Timetable slots.

    Permission matrix:
    ┌──────────────┬─────────────────────────────────────────────────────┐
    │ Role         │ What they can do                                    │
    ├──────────────┼─────────────────────────────────────────────────────┤
    │ Admin        │ Full CRUD — create, update, delete slots            │
    │ Faculty      │ GET only — view all timetable slots                 │
    │ Student      │ GET only — view all timetable slots                 │
    └──────────────┴─────────────────────────────────────────────────────┘

    Filtering query params (all optional, combinable):
        GET /api/timetable/?department=Computer Science
        GET /api/timetable/?semester=3
        GET /api/timetable/?day=Monday
        GET /api/timetable/?faculty_id=2

    Typical student use-case:
        GET /api/timetable/?department=Computer Science&semester=3
        → returns all slots for that department + semester (their class)

    Typical faculty use-case:
        GET /api/timetable/?faculty_id=2
        → returns all slots assigned to that faculty member
    """

    serializer_class = TimetableSerializer

    # ------------------------------------------------------------------
    # Permissions: read for all authenticated users, write for admin only
    # ------------------------------------------------------------------

    def get_permissions(self):
        """
        Safe methods (GET, HEAD, OPTIONS): any authenticated user.
        Unsafe methods (POST, PUT, PATCH, DELETE): admin only.
        """
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.IsAuthenticated()]
        return [IsAdmin()]

    # ------------------------------------------------------------------
    # Queryset with optional filters
    # ------------------------------------------------------------------

    def get_queryset(self):
        """
        Return all timetable slots, with optional filtering via
        query parameters.
        """
        queryset = Timetable.objects.all().select_related('faculty__user')

        # Filter by department name (case-insensitive partial match)
        department = self.request.query_params.get('department')
        if department:
            queryset = queryset.filter(department__icontains=department)

        # Filter by semester number (exact)
        semester = self.request.query_params.get('semester')
        if semester:
            queryset = queryset.filter(semester=semester)

        # Filter by day of the week (e.g. ?day=Monday)
        day = self.request.query_params.get('day')
        if day:
            queryset = queryset.filter(day__iexact=day)

        # Filter by faculty PK (e.g. ?faculty_id=2)
        faculty_id = self.request.query_params.get('faculty_id')
        if faculty_id:
            queryset = queryset.filter(faculty_id=faculty_id)

        # Filter by subject (case-insensitive partial match)
        subject = self.request.query_params.get('subject')
        if subject:
            queryset = queryset.filter(subject__icontains=subject)

        return queryset

MAX_TIMETABLE_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


@api_view(['POST'])
@permission_classes([IsAdmin])
@parser_classes([MultiPartParser, FormParser])
def upload_timetable_image(request):
    uploaded = request.FILES.get('image')
    if not uploaded:
        return Response(
            {'detail': 'No file received. Please select an image or PDF file.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if uploaded.size > MAX_TIMETABLE_FILE_SIZE:
        return Response(
            {'detail': 'File is too large. Maximum allowed size is 10 MB.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    filename = os.path.basename(uploaded.name or 'timetable').replace(' ', '_')
    content_type = (
        uploaded.content_type
        or mimetypes.guess_type(filename)[0]
        or 'application/octet-stream'
    )
    uploaded.seek(0)
    raw_bytes = uploaded.read()
    if not raw_bytes:
        return Response(
            {'detail': 'The selected file is empty (0 bytes). Please choose a valid image or PDF file.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Store directly in DB so uploads persist across Render restarts/redeploys.
    timetable_obj = TimetableImage.objects.create(
        file_data=raw_bytes,
        content_type=content_type,
        original_filename=filename,
        uploaded_by=request.user,
    )
    serializer = TimetableImageSerializer(timetable_obj, context={'request': request})
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def get_latest_timetable_image(request):
    latest_image = TimetableImage.objects.first()
    if latest_image:
        serializer = TimetableImageSerializer(latest_image, context={'request': request})
        return Response(serializer.data)
    return Response({'image': None, 'detail': 'No timetable image found.'}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def serve_timetable_file(request, pk, filename):
    try:
        obj = TimetableImage.objects.get(pk=pk)
    except TimetableImage.DoesNotExist:
        raise Http404("Timetable not found.")

    if obj.file_data:
        safe_name = os.path.basename(obj.original_filename or filename)
        content_type = (
            obj.content_type
            or mimetypes.guess_type(safe_name)[0]
            or 'application/octet-stream'
        )
        response = HttpResponse(bytes(obj.file_data), content_type=content_type)
        response['Content-Disposition'] = f'inline; filename="{safe_name}"'
        response['Cache-Control'] = 'public, max-age=3600'
        return response

    if obj.image and os.path.exists(obj.image.path):
        return FileResponse(open(obj.image.path, 'rb'))

    raise Http404("Timetable file is no longer available. Please re-upload it.")


@api_view(['DELETE'])
@permission_classes([IsAdmin])
def delete_timetable_image(request):
    count, _ = TimetableImage.objects.all().delete()
    return Response(
        {'detail': 'Timetable deleted successfully.', 'deleted': count},
        status=status.HTTP_200_OK,
    )
