if not defined PORT set PORT=3001

python manage.py migrate
if errorlevel 1 exit /b 1
python manage.py initialize_network
if errorlevel 1 exit /b 1
python manage.py runserver %PORT%